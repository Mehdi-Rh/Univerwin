import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";

using Http;
using OpenAPI;

namespace Univerwin.Auth;

model LoginRequest {
  @minLength(3)
  @maxLength(254)
  email: string;

  @minLength(1)
  @maxLength(200)
  password: string;
}

model Me {
  id: Uuid;
  name: string;
  email: string;
  role: Role;
}

/** Opens a session: sets the httpOnly session cookie. */
@route("/v1/auth/login")
@post
@extension("x-problem-codes", #["validation_failed", "invalid_credentials", "too_many_login_attempts", "service_unavailable"])
op login(@body body: LoginRequest): {
  @header("Set-Cookie") setCookie: string;
  @body me: Me;
} | Unauthenticated | Unprocessable | TooManyRequests | ServiceUnavailable;

/** Deletes the session and clears the cookie. */
@route("/v1/auth/logout")
@post
@extension("x-problem-codes", #["unauthenticated", "service_unavailable"])
op logout(): NoContentResponse | Unauthenticated | ServiceUnavailable;

@route("/v1/me")
@get
@extension("x-problem-codes", #["unauthenticated", "service_unavailable"])
op getMe(): Me | Unauthenticated | ServiceUnavailable;
