import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { normalizeSignatures } from "../print/certificate.js";

function mapOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    title: row.title,
    content: row.content,
    signatures: normalizeSignatures(row.signatures),
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function requireText(value, label, { min = 1, max = 160 } = {}) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length < min) {
    const err = new Error(`${label} is required.`);
    err.statusCode = 400;
    throw err;
  }
  if (text.length > max) {
    const err = new Error(`${label} must be at most ${max} characters.`);
    err.statusCode = 400;
    throw err;
  }
  return text;
}

function parsePayload(body = {}) {
  return {
    name: requireText(body.name, "Type name", { max: 80 }),
    title: requireText(body.title, "Printed title", { max: 120 }),
    content: requireText(body.content, "Content", { max: 8000 }),
    signatures: normalizeSignatures(body.signatures),
    isActive: body.isActive === false ? false : true,
  };
}

function uniqueNameError(error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const err = new Error("A certificate type with this name already exists.");
    err.statusCode = 400;
    return err;
  }
  return error;
}

class CertificatesService {
  async list(tenantId) {
    const rows = await prisma.certificateType.findMany({
      where: { tenantId },
      orderBy: [{ name: "asc" }],
    });
    return rows.map(mapOut);
  }

  async getById(id, tenantId) {
    const row = await prisma.certificateType.findFirst({
      where: { id, tenantId },
    });
    return mapOut(row);
  }

  async create(body, tenantId, userId) {
    const data = parsePayload(body);
    try {
      const row = await prisma.certificateType.create({
        data: {
          ...data,
          tenantId,
          createdById: userId || null,
          updatedById: userId || null,
        },
      });
      return mapOut(row);
    } catch (error) {
      throw uniqueNameError(error);
    }
  }

  async update(id, body, tenantId, userId) {
    const existing = await prisma.certificateType.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) return null;

    const data = parsePayload({
      ...body,
      isActive: body.isActive,
    });
    try {
      const row = await prisma.certificateType.update({
        where: { id },
        data: {
          ...data,
          updatedById: userId || null,
        },
      });
      return mapOut(row);
    } catch (error) {
      throw uniqueNameError(error);
    }
  }

  async remove(id, tenantId) {
    const existing = await prisma.certificateType.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) return null;
    await prisma.certificateType.delete({ where: { id } });
    return true;
  }
}

export default new CertificatesService();
