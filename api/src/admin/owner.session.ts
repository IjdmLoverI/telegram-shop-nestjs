import { type NestMiddleware, Inject, Injectable } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ShopError } from '../common/shop-error.js';
import { readToken, safeEqual, signToken } from '../common/signed-token.js';
import { Config } from '../config.js';

const COOKIE = 'shop_owner';
const SESSION_SECONDS = 7 * 24 * 60 * 60;

@Injectable()
export class OwnerSession {
  constructor(@Inject(Config) private readonly config: Config) {}

  open(login: string, password: string, response: Response): void {
    const { owner } = this.config;
    const known = safeEqual(login, owner.login);
    if (!safeEqual(password, owner.password) || !known) throw new ShopError('wrong_password', 401);
    this.setCookie(response, signToken('owner', SESSION_SECONDS, this.config.sessionSecret), {
      maxAge: SESSION_SECONDS * 1000,
    });
  }

  close(response: Response): void {
    this.setCookie(response, '', { maxAge: 0 });
  }

  isOpen(request: Request): boolean {
    const token = new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(request.headers.cookie ?? '')?.[1];
    return token !== undefined && readToken(token, this.config.sessionSecret) === 'owner';
  }

  private setCookie(response: Response, value: string, options: { maxAge: number }): void {
    response.cookie(COOKIE, value, {
      ...options,
      httpOnly: true,
      sameSite: 'strict',
      secure: this.config.publicUrl.startsWith('https://'),
    });
  }
}

/** The whole GraphQL endpoint is for the owner, so it is closed before a query is even read. */
@Injectable()
export class OwnerOnly implements NestMiddleware {
  constructor(@Inject(OwnerSession) private readonly session: OwnerSession) {}

  use(request: Request, response: Response, next: NextFunction): void {
    if (this.session.isOpen(request)) return next();
    response.status(401).json({ errors: [{ message: 'not_signed_in' }] });
  }
}
