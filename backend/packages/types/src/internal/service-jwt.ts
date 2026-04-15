// JWT payload shape for service-to-service internal calls
export interface ServiceJwtPayload {
  sub: string; // service name e.g. 'api-gateway'
  iat: number;
  exp: number;
}

// JWT payload shape for user access tokens
export interface UserJwtPayload {
  sub: string;       // user_id (UUID)
  email: string;
  tier: 'free' | 'premium';
  iat: number;
  exp: number;
}
