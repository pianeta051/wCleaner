import { Router } from "express";
import {
  addCustomerNote,
  deleteCustomerNote,
  editCustomerNote,
} from "../db/notes";
import { getCallerInfo } from "../authentication";
import { withMessages } from "../errors";
import { requireAdmin } from "../http";

export const notesRouter = Router();

notesRouter.post("/customers/:customerId/note", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const customerId = req.params.customerId;
  const { title, content, isFavourite = false } = req.body;

  if (!title) {
    res.status(400).json({ error: "Title cannot be empty" });
    return;
  }

  if (!content) {
    res.status(400).json({ error: "Content cannot be empty" });
    return;
  }

  const author = (await getCallerInfo(req))?.name;
  const timestamp = Date.now();

  const note = {
    title,
    content,
    author,
    timestamp,
    isFavourite,
  };

  const createdNote = await addCustomerNote(customerId, note).catch(
    withMessages({ CUSTOMER_NOT_FOUND: "The customer does not exist" })
  );

  res.json({
    note: {
      ...createdNote,
      customerId,
    },
  });
});

notesRouter.put(
  "/customers/:customerId/note/:noteId",
  async function (req, res) {
    requireAdmin(req, "User unauthorized");
    const customerId = req.params.customerId;
    const noteId = req.params.noteId;
    const { title, content, isFavourite = false } = req.body;

    if (!title) {
      res.status(400).json({ error: "Title cannot be empty" });
      return;
    }

    if (!content) {
      res.status(400).json({ error: "Content cannot be empty" });
      return;
    }

    const callerInfo = await getCallerInfo(req);
    const updatedBy =
      callerInfo?.name ?? callerInfo?.email ?? callerInfo?.userSub;

    const note = {
      title,
      content,
      isFavourite,
      updatedBy,
    };

    const updatedNote = await editCustomerNote(customerId, noteId, note).catch(
      withMessages({
        CUSTOMER_NOT_FOUND: "The customer does not exist",
        NOTE_NOT_FOUND: "The note does not exist",
      })
    );

    res.json({
      note: {
        ...updatedNote,
        customerId,
      },
    });
  }
);

notesRouter.delete(
  "/customers/:customerId/note/:noteId",
  async function (req, res) {
    requireAdmin(req, "User unauthorized");
    const noteId = req.params.noteId;
    const customerId = req.params.customerId;
    await deleteCustomerNote(customerId, noteId);
    res.json({ message: "Note Deleted" });
  }
);
