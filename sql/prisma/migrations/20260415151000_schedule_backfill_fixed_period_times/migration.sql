-- Backfill fixed start/end time by period for existing Schedule rows
UPDATE "Schedule"
SET
  "startTime" = CASE "period"
    WHEN 1 THEN TIME '07:00:00'
    WHEN 2 THEN TIME '07:50:00'
    WHEN 3 THEN TIME '08:45:00'
    WHEN 4 THEN TIME '09:35:00'
    WHEN 5 THEN TIME '10:25:00'
    WHEN 6 THEN TIME '14:00:00'
    WHEN 7 THEN TIME '14:50:00'
    WHEN 8 THEN TIME '15:45:00'
    WHEN 9 THEN TIME '16:35:00'
    ELSE "startTime"
  END,
  "endTime" = CASE "period"
    WHEN 1 THEN TIME '07:45:00'
    WHEN 2 THEN TIME '08:35:00'
    WHEN 3 THEN TIME '09:30:00'
    WHEN 4 THEN TIME '10:20:00'
    WHEN 5 THEN TIME '11:10:00'
    WHEN 6 THEN TIME '14:45:00'
    WHEN 7 THEN TIME '15:35:00'
    WHEN 8 THEN TIME '16:30:00'
    WHEN 9 THEN TIME '17:20:00'
    ELSE "endTime"
  END;
