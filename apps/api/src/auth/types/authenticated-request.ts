import { Request } from 'express';

export type AuthenticatedUser = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
};

export type AuthenticatedRequest = Request & { user: AuthenticatedUser };
