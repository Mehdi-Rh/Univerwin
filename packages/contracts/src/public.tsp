import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";

using Http;
using OpenAPI;

namespace Univerwin.Public;

/** Only what proves the certificate: never the email (EDU-3). */
model CertificateCheck {
  holderName: string;
  courseTitle: string;
  issuedAt: utcDateTime;
}

@route("/v1/certificates/{code}")
@get
@extension("x-problem-codes", #["validation_failed", "certificate_not_found"])
op getCertificate(
  /** 12 base32 characters, with or without the `XXXX-XXXX-XXXX` dashes. */
  @path
  @pattern("^[A-Za-z2-7]{4}-?[A-Za-z2-7]{4}-?[A-Za-z2-7]{4}$")
  code: string,
): CertificateCheck | NotFound | Unprocessable;
