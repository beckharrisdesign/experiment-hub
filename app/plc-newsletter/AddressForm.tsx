import { Button, Input, Label } from "@beckharrisdesign/mvds";
import { JOIN_PATH } from "@/lib/plc-newsletter/config";

interface AddressFormProps {
  button: string;
  /** What they typed last time, to fix rather than retype. */
  address?: string;
  /** Sits beside the button, such as Cancel. */
  children?: React.ReactNode;
}

/** Asks for an address and starts again from the footer form's own address, so it works without scripts. */
export default function AddressForm({ button, address, children }: AddressFormProps) {
  return (
    <form action={JOIN_PATH} method="post" className="plc-group plc-form">
      <Label htmlFor="plc-email" className="plc-type plc-small block font-semibold">
        Your email address
      </Label>
      <div className="plc-control">
        <Input
          id="plc-email"
          size="lg"
          type="email"
          name="email"
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={address}
        />
      </div>
      <div className="plc-control">
        <Button type="submit" size="xl" className="font-semibold">
          {button}
        </Button>
        {children}
      </div>
    </form>
  );
}
