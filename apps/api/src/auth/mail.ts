import nodemailer from "nodemailer";

/**
 * THE MAIL SEAM (ADR 0014). Only "forgot password" sends mail, and only when a mail service is
 * configured (SMTP_URL). With none, `enabled` is false: the forgot-password route answers
 * "not_available" and the app tells the owner to ask the team instead.
 *
 * What a message holds is never logged: a reset link in a log would let anyone who reads the
 * log take over the login (docs/data-map.md, "Logs").
 */

export interface OutgoingMessage {
  /** The address the person typed. Used for this one message, never stored. */
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  readonly enabled: boolean;
  send(message: OutgoingMessage): Promise<void>;
}

/** No mail service: nothing can be sent. */
export const noMailer: Mailer = {
  enabled: false,
  send() {
    return Promise.reject(new Error("No mail service is configured (SMTP_URL)."));
  },
};

/**
 * The SMTP settings: the address from SMTP_URL, and encryption always on. A reset link is a key to
 * the owner's login, so it never travels to the mail service unencrypted: smtps:// is encrypted
 * from the start, and smtp:// must switch to encryption (STARTTLS) before sending, or the send
 * fails (ASVS v5.0.0-12.3.1).
 */
export function smtpTransportOptions(smtpUrl: string): { url: string; requireTLS: true } {
  return { url: smtpUrl, requireTLS: true };
}

/** A real mail service, through nodemailer's SMTP transport. */
export function smtpMailer(smtpUrl: string, from: string): Mailer {
  const transport = nodemailer.createTransport(smtpTransportOptions(smtpUrl));
  return {
    enabled: true,
    async send(message) {
      await transport.sendMail({ from, ...message });
    },
  };
}

/** For tests: keeps every message so a test can read the link from it. */
export function memoryMailer(): Mailer & { sent: OutgoingMessage[] } {
  const sent: OutgoingMessage[] = [];
  return {
    enabled: true,
    sent,
    send(message) {
      sent.push(message);
      return Promise.resolve();
    },
  };
}
