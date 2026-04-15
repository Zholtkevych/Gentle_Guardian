import { readFileSync } from 'fs';

export interface JwtKeys {
  privateKey: string;
  publicKey: string;
}

export function loadJwtKeys(privatePath: string, publicPath: string): JwtKeys {
  const privateKey = readFileSync(privatePath, 'utf8');
  const publicKey = readFileSync(publicPath, 'utf8');
  return { privateKey, publicKey };
}
