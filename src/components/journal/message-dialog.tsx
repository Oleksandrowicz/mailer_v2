"use client";

import { ArrowUpRight, Mail } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, ButtonLink } from "@/components/ui/button";
import { MessageView } from "./message-view";
import type { JournalRow } from "./rows";

type Props = {
  row: JournalRow | null;
  timeZoneLabel: string;
  onClose: () => void;
};

export function MessageDialog({ row, timeZoneLabel, onClose }: Props) {
  return (
    <Dialog
      open={row !== null}
      onClose={onClose}
      icon={<Mail className="size-5" aria-hidden="true" />}
      title={row?.subject ?? ""}
      subtitle={row ? `${row.recipient} · ${row.timeRelative}` : undefined}
      footer={
        row ? (
          <>
            <ButtonLink href={`/messages/${row.id}`} variant="secondary" size="md">
              Сторінка листа
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </ButtonLink>
            <Button variant="primary" size="md" onClick={onClose}>
              Закрити
            </Button>
          </>
        ) : null
      }
    >
      {row ? <MessageView row={row} timeZoneLabel={timeZoneLabel} /> : null}
    </Dialog>
  );
}
