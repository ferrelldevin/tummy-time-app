import type { Server } from "node:http";
export function startServer(folder: string, port: number, host?: string): Promise<Server>;
