import { NextFunction, Response } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { Controller, Route } from "../../../decorators";
import { Authorize, TokenHandler } from "../../../middleware";
import { API } from "../../../constants";
import { Error, Success } from "../../../shared";
import { LoginRequest } from "../../../types";
import { pool } from "../../../config";

// Students' own notes on terms ("My notes"), stored online per account so they are never
// lost: not when a term is unbookmarked, the app is reinstalled or the phone changes.
// Every route works only on the signed-in user's own notes (the user comes from the token).

const MAX_NOTE = 2000;
const MAX_IMPORT = 500;

const toTermId = (value: unknown): number => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 0;
};

// Saves (or, for empty text, deletes) one note. `updatedAt` lets an older copy lose to a newer one.
const writeNote = async (UserId: number, TermId: number, text: string, updatedAt?: Date) => {
  const note = text.trim();
  if (!note) {
    await pool.execute("DELETE FROM `termnote` WHERE `UserId` = ? AND `TermId` = ?", [UserId, TermId]);
    return;
  }
  const when = updatedAt && !isNaN(updatedAt.getTime()) ? updatedAt : new Date();
  await pool.execute<ResultSetHeader>(
    "INSERT INTO `termnote` (`UserId`, `TermId`, `Note`, `DateCreated`, `DateUpdated`) VALUES (?, ?, ?, ?, ?) " +
      "ON DUPLICATE KEY UPDATE `Note` = IF(VALUES(`DateUpdated`) >= `DateUpdated`, VALUES(`Note`), `Note`), " +
      "`DateUpdated` = GREATEST(`DateUpdated`, VALUES(`DateUpdated`))",
    [UserId, TermId, note.slice(0, MAX_NOTE), when, when],
  );
};

const logError = (where: string, error: any) => {
  logging.log("----------------------------------------");
  logging.error(`NoteController [${where}]:`, error?.message);
  logging.log("----------------------------------------");
};

@Controller(`${API}/user/notes`)
export default class NoteController {
  // All of the caller's notes, newest first, with the term's name and volume for the
  // "My notes" list: [{ TermId, Note, DateUpdated, Term, ChapterId, Volume }].
  @Route("get", "/me", TokenHandler.verifyToken)
  async getMine(req: LoginRequest, res: Response, next: NextFunction) {
    try {
      const UserId = Authorize.getAuthUserId(req);
      if (!UserId) return res.status(403).json({ data: false, message: Error.m034 });
      const [rows] = await pool.execute<RowDataPacket[]>(
        "SELECT n.`TermId`, n.`Note`, n.`DateUpdated`, t.`Term`, t.`ChapterId`, c.`Title` AS `Volume` " +
          "FROM `termnote` n JOIN `term` t ON t.`Id` = n.`TermId` LEFT JOIN `chapter` c ON c.`Id` = t.`ChapterId` " +
          "WHERE n.`UserId` = ? ORDER BY n.`DateUpdated` DESC",
        [UserId],
      );
      return res.status(200).json({ data: rows, message: Success.m001 });
    } catch (error: any) {
      logError("me", error);
      return res.status(500).json({ data: false, message: Error.m001 });
    }
  } // GET-MY-NOTES

  // Saves the caller's note for one term. Body: { Note: string } (empty deletes it).
  @Route("put", "/me/:TermId", TokenHandler.verifyToken)
  async save(req: LoginRequest, res: Response, next: NextFunction) {
    try {
      const UserId = Authorize.getAuthUserId(req);
      if (!UserId) return res.status(403).json({ data: false, message: Error.m034 });
      const TermId = toTermId(req.params.TermId);
      const text = req.body?.Note;
      if (!TermId || typeof text !== "string") return res.status(400).json({ data: false, message: Error.m001 });
      if (text.length > MAX_NOTE) return res.status(400).json({ data: false, message: `Notes can be up to ${MAX_NOTE} characters.` });
      await writeNote(UserId, TermId, text);
      return res.status(200).json({ data: true, message: Success.m001 });
    } catch (error: any) {
      // A term that no longer exists fails the foreign key: nothing to save.
      if (error?.code === "ER_NO_REFERENCED_ROW_2") return res.status(404).json({ data: false, message: Error.m011 });
      logError("save", error);
      return res.status(500).json({ data: false, message: Error.m001 });
    }
  } // SAVE-NOTE

  // One-time upload of notes kept only on the phone by older app versions.
  // Body: { Notes: [{ TermId, Note, UpdatedAt }] }. A newer note already online is kept.
  @Route("post", "/me/import", TokenHandler.verifyToken)
  async importMine(req: LoginRequest, res: Response, next: NextFunction) {
    try {
      const UserId = Authorize.getAuthUserId(req);
      if (!UserId) return res.status(403).json({ data: false, message: Error.m034 });
      const notes = Array.isArray(req.body?.Notes) ? req.body.Notes.slice(0, MAX_IMPORT) : null;
      if (!notes) return res.status(400).json({ data: false, message: Error.m001 });
      let saved = 0;
      for (const item of notes) {
        const TermId = toTermId(item?.TermId);
        if (!TermId || typeof item?.Note !== "string" || !item.Note.trim()) continue;
        try {
          await writeNote(UserId, TermId, item.Note.slice(0, MAX_NOTE), new Date(item.UpdatedAt));
          saved++;
        } catch (error: any) {
          if (error?.code !== "ER_NO_REFERENCED_ROW_2") throw error; // skip deleted terms
        }
      }
      return res.status(200).json({ data: { saved }, message: Success.m001 });
    } catch (error: any) {
      logError("import", error);
      return res.status(500).json({ data: false, message: Error.m001 });
    }
  } // IMPORT-NOTES
}
