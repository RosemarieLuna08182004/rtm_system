-- Students' own notes on terms ("My notes"), saved online so they survive unbookmarking,
-- reinstalling the app or changing phones. One note per user per term.
-- Used by backend/src/controllers/transactionControllers/noteController.
-- Safe to run more than once: nothing changes if the table already exists.

CREATE TABLE IF NOT EXISTS `termnote` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `UserId` int NOT NULL,
  `TermId` int NOT NULL,
  `Note` text NOT NULL,                          -- up to 2,000 characters (checked by the server)
  `DateCreated` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `DateUpdated` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `uq_termnote_user_term` (`UserId`, `TermId`),
  KEY `idx_termnote_term` (`TermId`),
  CONSTRAINT `fk_termnote_user` FOREIGN KEY (`UserId`) REFERENCES `user` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `fk_termnote_term` FOREIGN KEY (`TermId`) REFERENCES `term` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Check
SELECT COUNT(*) AS notes FROM `termnote`;
