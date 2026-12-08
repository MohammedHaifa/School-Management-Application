import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getClearAuthCookieOptions } from "../../auth/auth-cookie.js";

export function pdfResponse(bytes, filename) {
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export function printError(error) {
  const status = error?.statusCode || (error?.code === "UNAUTHENTICATED" ? 401 : 400);
  const httpStatus = status >= 400 && status < 600 ? status : 500;
  const body = {
    status: "fail",
    data: null,
    message: error?.message || "Failed to generate PDF.",
  };
  if (error?.code) body.code = error.code;
  const response = NextResponse.json(body, { status: httpStatus });
  if (httpStatus === 401 && error?.code === "CORPORATE_ACCESS_REVOKED") {
    response.cookies.set(AUTH_COOKIE_NAME, "", getClearAuthCookieOptions());
  }
  return response;
}

export async function tenantUser(req) {
  const { assertCorporateSession } = await import("../corporates/corporate-session.js");
  await assertCorporateSession(req.user);
  const user = req.user;
  const tenantId = user?.tenantId;
  if (!user?.userId || !tenantId) {
    const err = new Error("Authenticated school context is required.");
    err.statusCode = 403;
    throw err;
  }
  return { userId: user.userId, tenantId };
}
