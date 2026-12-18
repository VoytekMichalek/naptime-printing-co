import { Picker } from "../../components/ui/Picker";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { userInviteSchema, type Person } from "@naptime/shared";
import { toast } from "sonner";
import { api, send, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Panel,
  Field,
  Input,
  Modal,
  Pill,
  ErrorState,
  Loading,
} from "../../components/ui/primitives";
type Result = { inviteUrl?: string; expiresAt?: string };
export function Users() {
  const q = useQuery({
    queryKey: ["users"],
    queryFn: () => api<Person[]>("/access/users"),
  });
  const [adding, setAdding] = useState(false),
    [confirm, setConfirm] = useState<{ user: Person; action: string } | null>(
      null,
    ),
    [invite, setInvite] = useState<Result | null>(null);
  const form = useForm<
    z.input<typeof userInviteSchema>,
    unknown,
    z.output<typeof userInviteSchema>
  >({
    resolver: zodResolver(userInviteSchema),
    defaultValues: { role: "member" },
  });
  const add = useAction(async (v: z.output<typeof userInviteSchema>) => {
    setInvite(await send("/access/users", v));
    setAdding(false);
    form.reset();
  });
  const act = useAction(async () => {
    if (!confirm) return;
    const r = await send<Result>(
      "/access/users/" + confirm.user.id + "/" + confirm.action,
      { role: confirm.user.role === "admin" ? "member" : "admin" },
    );
    if (r.inviteUrl) setInvite(r);
    setConfirm(null);
  });
  return (
    <>
      <Heading
        title="People in the studio"
        description="Each person has their own account and passkeys."
      >
        <Button onClick={() => setAdding(true)}>Invite someone</Button>
      </Heading>
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} />
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="stacked people">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Access</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <p className="font-semibold">{u.name}</p>
                      <p className="mt-1 text-xs text-stone-500">{u.email}</p>
                    </td>
                    <td>{u.role}</td>
                    <td>
                      <Pill>{u.state}</Pill>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setConfirm({ user: u, action: "role" })
                          }
                        >
                          Change role
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setConfirm({
                              user: u,
                              action:
                                u.state === "active" ? "reset" : "reinvite",
                            })
                          }
                        >
                          {u.state === "active"
                            ? "Reset access"
                            : "New invitation"}
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setConfirm({ user: u, action: "delete" })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      <Modal
        title="Invite someone"
        description="You’ll get a private link to share with them yourself. No email is sent."
        open={adding}
        onOpenChange={setAdding}
      >
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((v) => add.mutate(v))}
        >
          <Field label="Name" error={form.formState.errors.name?.message}>
            <Input {...form.register("name")} />
          </Field>
          <Field label="Email" error={form.formState.errors.email?.message}>
            <Input type="email" {...form.register("email")} />
          </Field>
          <Field label="Role">
            <Picker
              value={form.watch("role") ?? "member"}
              onPick={(v) =>
                form.setValue("role", v === "admin" ? "admin" : "member")
              }
              choices={[
                ["admin", "Administrator — studio and users"],
                ["member", "Member — studio only"],
              ]}
            />
          </Field>
          <Button disabled={add.isPending}>Create invitation</Button>
        </form>
      </Modal>
      <Modal
        title={
          confirm?.action === "role"
            ? "Change role?"
            : confirm?.action === "delete"
              ? "Remove this person?"
              : confirm?.action === "reset"
                ? "Reset access?"
                : "Replace the invitation?"
        }
        description={
          confirm?.action === "role"
            ? `${confirm.user.name} will become ${confirm.user.role === "admin" ? "a member" : "an administrator"}. Existing sessions will end.`
            : confirm?.action === "delete"
              ? "Their access, sessions and passkeys will be revoked. Business records will remain."
              : confirm?.action === "reset"
                ? "All their passkeys and sessions will be revoked. Share the new invitation privately."
                : "Previous invitation links will stop working."
        }
        open={!!confirm}
        onOpenChange={(v) => {
          if (!v) setConfirm(null);
        }}
      >
        <Button
          variant="destructive"
          disabled={act.isPending}
          onClick={() => act.mutate()}
        >
          Confirm
        </Button>
      </Modal>
      <Modal
        title="Invitation ready"
        description="Share this link privately with the intended person. It expires in seven days and can only be used once."
        open={!!invite}
        onOpenChange={(v) => {
          if (!v) setInvite(null);
        }}
      >
        <Field label="Private invitation link">
          <Input readOnly value={invite?.inviteUrl ?? ""} />
        </Field>
        <Button
          className="mt-4"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite?.inviteUrl ?? "");
              toast.success("Invitation copied");
            } catch {
              toast.error("Select and copy the link above.");
            }
          }}
        >
          Copy invitation
        </Button>
      </Modal>
    </>
  );
}
