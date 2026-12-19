-- Overlay chat commands: a per-overlay switch for the public text endpoint
-- (!level, !meta, !recorde) that Nightbot, StreamElements or Streamlabs call.
-- Off for every existing overlay. Block positions (x/y) live inside the
-- existing "blocks" JSON column, so they need no change here.

-- AlterTable
ALTER TABLE "OverlayConfig" ADD COLUMN "chatCommands" BOOLEAN NOT NULL DEFAULT false;
