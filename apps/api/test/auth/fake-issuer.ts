import { createHash, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { exportJWK, generateKeyPair, SignJWT, type JWK } from "jose";

/**
 * A stand-in for Google or Microsoft in tests: a tiny OpenID Connect issuer on 127.0.0.1 that
 * serves its discovery document, its public key and a token endpoint. It never runs outside a
 * test and reaches nothing on the internet. It checks the PKCE verifier like a real issuer, so a
 * test can see that the API sends the right one.
 */
export interface IssuedCode {
  subject: string;
  nonce: string;
  codeChallenge: string;
  /** To test the API's checks: a different nonce or audience in the ID token. */
  tamper?: { nonce?: string; audience?: string };
}

export interface FakeIssuer {
  issuer: string;
  clientId: string;
  clientSecret: string;
  /** Registers a one-time code, as the issuer would after the person signs in. */
  issue(code: IssuedCode): string;
  /** How many token requests arrived (one per callback that got that far). */
  readonly tokenRequests: number;
  close(): Promise<void>;
}

export async function startFakeIssuer(): Promise<FakeIssuer> {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256", use: "sig" };
  const codes = new Map<string, IssuedCode>();
  const clientId = "made-up-client-id";
  const clientSecret = "made-up-client-secret";
  let issuer = "";
  const state = { tokenRequests: 0 };

  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", issuer);
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify(body));
    };
    if (req.method === "GET" && url.pathname === "/.well-known/openid-configuration") {
      send(200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        response_types_supported: ["code"],
        subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"],
        code_challenge_methods_supported: ["S256"],
      });
      return;
    }
    if (req.method === "GET" && url.pathname === "/jwks") {
      send(200, { keys: [jwk] });
      return;
    }
    if (req.method === "POST" && url.pathname === "/token") {
      let raw = "";
      req.setEncoding("utf8");
      req.on("data", (chunk: string) => {
        raw += chunk;
      });
      req.on("end", () => {
        state.tokenRequests += 1;
        void answerToken(new URLSearchParams(raw)).then(([status, body]) => {
          send(status, body);
        });
      });
      return;
    }
    send(404, { error: "not_found" });
  });

  async function answerToken(form: URLSearchParams): Promise<[number, unknown]> {
    const code = form.get("code") ?? "";
    const issued = codes.get(code);
    codes.delete(code);
    const verifier = form.get("code_verifier") ?? "";
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    if (challenge !== issued?.codeChallenge) {
      return [400, { error: "invalid_grant" }];
    }
    const idToken = await new SignJWT({ nonce: issued.tamper?.nonce ?? issued.nonce })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer(issuer)
      .setSubject(issued.subject)
      .setAudience(issued.tamper?.audience ?? clientId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
    return [
      200,
      { access_token: randomUUID(), token_type: "Bearer", expires_in: 300, id_token: idToken },
    ];
  }

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  issuer = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;

  return {
    issuer,
    clientId,
    clientSecret,
    issue(code) {
      const value = randomUUID();
      codes.set(value, code);
      return value;
    },
    get tokenRequests() {
      return state.tokenRequests;
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      }),
  };
}
