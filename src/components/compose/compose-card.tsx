import { Card } from "@/components/ui/card";
import { ComposeForm } from "@/components/compose/compose-form";

type Props = {
  maxRecipients: number;
  className?: string;
};

/** Server wrapper: renders the client composer inside its bento card. */
export function ComposeCard({ maxRecipients, className }: Props) {
  return (
    <Card id="compose" className={className}>
      <div className="p-6">
        <ComposeForm maxRecipients={maxRecipients} />
      </div>
    </Card>
  );
}
