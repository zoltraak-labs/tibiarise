import {
  Cursor,
  Drop,
  Fire,
  FirstAid,
  Lightning,
  Shield,
  Snowflake,
  Sword,
  User,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./landing-scenes.module.css";

/**
 * Drawn stand-ins for the companion over the game, one per feature. They are
 * illustrations, not captures: no Tibia art, and hidden from screen readers
 * because the text beside each one says the same. Every resting style is the
 * finished picture, so reduced motion shows a complete still.
 */
function Screen({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className={styles.screen}>
      <div className={styles.floor} />
      {children}
    </div>
  );
}

const SLOTS = [Sword, Lightning, Fire, Shield, Snowflake, Drop, FirstAid];
/** The slot whose cooldown the scenes follow. */
const WATCHED = 2;

function ActionBar({ pressed = false }: { pressed?: boolean }) {
  return (
    <div className={styles.bar}>
      {SLOTS.map((Icon, index) => (
        <span key={index} className={styles.slot}>
          <Icon size={18} weight="fill" />
          {index === WATCHED && !pressed && (
            <span className={styles.cooldown} />
          )}
          <span className={styles.hotkey}>{index + 1}</span>
        </span>
      ))}
    </div>
  );
}

function Player() {
  return (
    <span className={styles.player}>
      <span className={styles.health} />
      <User size={26} weight="fill" />
    </span>
  );
}

function Key({ children, className }: { children: string; className: string }) {
  return <span className={cn(styles.key, className)}>{children}</span>;
}

/** Click the icon, click beside the character, and the cooldown lives there. */
export function MirrorsScene() {
  return (
    <Screen>
      <Player />
      <ActionBar />
      <span className={styles.pick} />
      <span className={styles.mirror}>
        <Fire size={30} weight="fill" />
        <span className={styles.cooldown} />
      </span>
      <Cursor size={24} weight="fill" className={styles.cursor} />
    </Screen>
  );
}

/** One key casts the spell and starts the countdown. */
export function TimersScene() {
  return (
    <Screen>
      <Player />
      <div className={styles.timer}>
        <span className={styles.timerHead}>
          <span>Utito Tempo</span>
          <span className={styles.count}>
            <span className={styles.digits}>
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                <span key={n}>{n}s</span>
              ))}
            </span>
          </span>
        </span>
        <span className={styles.track}>
          <span className={styles.fill} />
        </span>
      </div>
      <Key className={styles.timerKey}>5</Key>
    </Screen>
  );
}

/** Crop, one hotkey, and the picture is in the chat. */
export function SnapScene() {
  return (
    <Screen>
      <Player />
      <span className={styles.crop} />
      <div className={styles.keys}>
        <Key className={styles.snapKey}>Ctrl</Key>
        <Key className={styles.snapKey}>Shift</Key>
        <Key className={styles.snapKey}>S</Key>
      </div>
      <div className={styles.chat}>
        <span className={styles.avatar} />
        <span className={styles.message}>
          <span className={styles.line} />
          <span className={styles.shot}>
            <User size={20} weight="fill" />
          </span>
        </span>
      </div>
    </Screen>
  );
}
