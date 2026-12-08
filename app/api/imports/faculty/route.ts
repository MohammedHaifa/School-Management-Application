import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { importFacultyFromExcel } from "@/lib/backend/modules/imports/imports.service.js";
import { Guard } from '@/lib/backend/rbac/guards.js'
import { extractAuthToken } from "@/lib/auth/auth-cookie"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"

export async function POST(req: NextRequest) {
  const blocked = corporateRevokedResponse(await Guard.action(req, 'imports:execute'))
  if (blocked) return blocked
  try {
    // ── Auth: JWT/cookie tenant only (#11 — never client header switch) ───
    let tenantId: string | null = null;
    const token = extractAuthToken(req);
    if (token) {
      try {
        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET || "your_jwt_secret"
        ) as any;
        if (decoded?.userType === "company") {
          tenantId = null;
        } else {
          tenantId = decoded?.tenantId || null;
        }
      } catch {
        // Invalid token — handled below
      }
    }

    if (!tenantId) {
      return NextResponse.json(
        {
          success: false,
          summary: { totalRows: 0, successful: 0, failed: 0 },
          errors: [{ row: 0, field: "_auth", value: "", error: "Authentication required. Missing tenant context." }],
        },
        { status: 401 }
      );
    }

    // ── Parse multipart form data ─────────────────────────────────────────
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        {
          success: false,
          summary: { totalRows: 0, successful: 0, failed: 0 },
          errors: [
            { row: 0, field: "_form", value: "", error: "Missing required field: file" },
          ],
        },
        { status: 400 }
      );
    }

    // Validate file type
    const validTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
      "application/vnd.ms-excel", // .xls
      "text/csv", // .csv
    ];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(xlsx|xls|csv)$/i)) {
      return NextResponse.json(
        {
          success: false,
          summary: { totalRows: 0, successful: 0, failed: 0 },
          errors: [
            { row: 0, field: "file", value: file.name, error: "Invalid file type. Only .xlsx, .xls, and .csv files are supported." },
          ],
        },
        { status: 400 }
      );
    }

    // ── Read file buffer ──────────────────────────────────────────────────
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // ── Import ────────────────────────────────────────────────────────────
    const result = await importFacultyFromExcel(buffer, tenantId);

    if (result.success) {
      return NextResponse.json(result, { status: 200 });
    } else {
      return NextResponse.json(result, { status: 422 });
    }
  } catch (error: any) {
    console.error("Faculty import error:", error);
    return NextResponse.json(
      {
        success: false,
        summary: { totalRows: 0, successful: 0, failed: 0 },
        errors: [
          { row: 0, field: "_system", value: "", error: error.message || "An unexpected error occurred during import." },
        ],
      },
      { status: 500 }
    );
  }
}