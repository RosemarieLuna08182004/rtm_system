import { pool } from "../../../../config";
import { isDefault } from "../../../../functions";
import { DBTable, Error, Success } from "../../../../shared";
import { ModelResponse } from "../../../../types";

// Deleting a term also deletes its word parts (termline rows) in the same
// transaction. Bookmarks (userterms) and notes (termnote) go with it through
// their ON DELETE CASCADE keys. Before this, a term that had any word parts
// could never be deleted ("Record is currently in used").
export const removeModel = async (Id: number = 0): Promise<ModelResponse> => {
  if (!Id || typeof Id !== 'number') return { data: false, message: Error.m014 }
  try {
    if ((await isDefault(Id, DBTable.t003)).data) return { data: false, message: Error.m017 }
  } catch (error: any) {
    logging.error("TermTable-Model [removeModel]:", error.message);
    return { data: false, message: Error.m001 };
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(`DELETE FROM termline WHERE TermId = ?`, [Id]);
    const [result]: any = await connection.query(`DELETE FROM term WHERE Id = ?`, [Id]);
    if (!result?.affectedRows) {
      await connection.rollback();
      return { data: false, message: Error.m014 }
    }
    await connection.commit();
    return { data: true, message: Success.m003 }
  } catch (error: any) {
    await connection.rollback().catch(() => undefined);
    logging.log("----------------------------------------");
    logging.error("TermTable-Model [removeModel]:", error.message);
    logging.log("----------------------------------------");
    return { data: false, message: Error.m001 };
  } finally {
    connection.release();
  }
};
