import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "../../lib/auth";
import { useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Panel,
  Field,
  Input,
  Modal,
  ErrorState,
  Loading,
} from "../../components/ui/primitives";
export function Account() {
  const [name, setName] = useState(""),
    [removing, setRemoving] = useState<string | null>(null);
  const keys = useQuery({
    queryKey: ["passkeys"],
    queryFn: async () => {
      const r = await authClient.passkey.listUserPasskeys();
      if (r.error) throw new Error(r.error.message);
      return r.data;
    },
  });
  const sessions = useQuery({
    queryKey: ["sessions"],
    queryFn: async () => {
      const r = await authClient.listSessions();
      if (r.error) throw new Error(r.error.message);
      return r.data;
    },
  });
  const add = useAction(
    async () => {
      const r = await authClient.passkey.addPasskey({
        name: name || "My passkey",
      });
      if (r.error)
        throw new Error(r.error.message ?? "Passkey setup was cancelled.");
    },
    () => setName(""),
  );
  const remove = useAction(
    async () => {
      const r = await authClient.passkey.deletePasskey({ id: removing! });
      if (r.error) throw new Error(r.error.message);
    },
    () => setRemoving(null),
  );
  const revoke = useAction(async () => {
    const r = await authClient.revokeOtherSessions();
    if (r.error) throw new Error(r.error.message);
  });
  return (
    <>
      <Heading title="My account" description="Your own keys to the studio." />
      <div className="account-panels">
        <Panel>
          <h2 className="mb-2 text-lg font-semibold">Passkeys</h2>
          <p className="mb-5 text-sm text-stone-500">
            Add a spare passkey on another device or password manager before
            removing an old one.
          </p>
          {keys.isPending ? (
            <Loading />
          ) : keys.error ? (
            <ErrorState error={keys.error} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {keys.data?.map((k) => (
                <li
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <p className="text-sm font-semibold">{k.name || "Passkey"}</p>
                  <Button variant="outline" onClick={() => setRemoving(k.id)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="mt-6 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              add.mutate();
            }}
          >
            <Field label="Name your new passkey">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. My phone"
              />
            </Field>
            <Button disabled={add.isPending}>Add passkey</Button>
          </form>
        </Panel>
        <Panel>
          <h2 className="mb-4 text-lg font-semibold">Signed-in devices</h2>
          {sessions.error ? (
            <ErrorState error={sessions.error} />
          ) : (
            <p className="mb-4 text-sm text-stone-500">
              {sessions.data?.length ?? "…"} active session(s). Sign out other
              devices if you no longer use them.
            </p>
          )}
          <Button
            variant="outline"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate()}
          >
            Sign out other devices
          </Button>
        </Panel>
      </div>
      <Modal
        title="Remove this passkey?"
        description="This device or saved key will no longer be able to sign in. Keep at least one working passkey."
        open={!!removing}
        onOpenChange={(v) => {
          if (!v) setRemoving(null);
        }}
      >
        <Button
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          Remove passkey
        </Button>
      </Modal>
    </>
  );
}
