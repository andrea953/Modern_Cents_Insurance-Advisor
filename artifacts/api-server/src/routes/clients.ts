import { Router, type Request, type Response, type NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { eq, and, desc } from "drizzle-orm";
import { db, clientsTable } from "@workspace/db";
import {
  CreateClientBody,
  UpdateClientBody,
  GetClientParams,
  UpdateClientParams,
  DeleteClientParams,
} from "@workspace/api-zod";

type AuthedRequest = Request & { userId: string };

const router: ReturnType<typeof Router> = Router();

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  (req as AuthedRequest).userId = String(userId);
  next();
}

router.use(requireAuth);

router.get("/clients", async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const rows = await db
    .select({
      id: clientsTable.id,
      name: clientsTable.name,
      createdAt: clientsTable.createdAt,
      updatedAt: clientsTable.updatedAt,
    })
    .from(clientsTable)
    .where(eq(clientsTable.userId, userId))
    .orderBy(desc(clientsTable.updatedAt));
  res.json(rows);
});

router.post("/clients", async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const parse = CreateClientBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid input", details: parse.error.issues });
    return;
  }
  const [row] = await db
    .insert(clientsTable)
    .values({ userId, name: parse.data.name, data: parse.data.data })
    .returning();
  res.status(201).json(row);
});

router.get("/clients/:id", async (req, res) => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = GetClientParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [row] = await db
    .select()
    .from(clientsTable)
    .where(and(eq(clientsTable.id, params.data.id), eq(clientsTable.userId, userId)));
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(row);
});

router.put("/clients/:id", async (req, res) => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = UpdateClientParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parse = UpdateClientBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid input", details: parse.error.issues });
    return;
  }
  const [row] = await db
    .update(clientsTable)
    .set({ name: parse.data.name, data: parse.data.data, updatedAt: new Date() })
    .where(and(eq(clientsTable.id, params.data.id), eq(clientsTable.userId, userId)))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(row);
});

router.delete("/clients/:id", async (req, res) => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = DeleteClientParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const result = await db
    .delete(clientsTable)
    .where(and(eq(clientsTable.id, params.data.id), eq(clientsTable.userId, userId)))
    .returning({ id: clientsTable.id });
  if (result.length === 0) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.status(204).end();
});

export default router;
