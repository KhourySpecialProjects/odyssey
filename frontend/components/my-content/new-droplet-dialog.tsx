"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DROPLET_TYPES } from "@/lib/droplet-categories";
import { DROPLET_FILTERS } from "@/lib/globals";
import { NewDropletSchema } from "@/lib/validations/droplet";
import { createDroplet, findDropletByName } from "@/lib/requests/droplet";

const FORM_ID = "new-droplet-form";
const DUPLICATE_MESSAGE =
  "A droplet with this name already exists. Choose another name.";

const typeOptions =
  DROPLET_FILTERS.find((f) => f.name === "type")?.options ?? [];

interface NewDropletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

interface FieldErrors {
  name?: string;
  type?: string;
}

export function NewDropletDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: NewDropletDialogProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [existing, setExisting] = useState<{
    slug: string;
    name: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const firstTypeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) return;
    setName("");
    setType("");
    setErrors({});
    setExisting(null);
    setFormError(null);
    setPending(false);
  }, [open]);

  // Explain who holds the name; any lookup failure keeps the generic message.
  async function describeDuplicate(dropletName: string) {
    try {
      const found = await findDropletByName(dropletName);
      if (found && !found.isDraft && found.slug) {
        setExisting({ slug: found.slug, name: dropletName });
        return "A published droplet with this name already exists.";
      }
      if (found?.isDraft) {
        return `A droplet with this name is in progress. Contact ${found.authorName ?? "the author"} to become a co-author.`;
      }
    } catch {
      // fall through to the generic message
    }
    return DUPLICATE_MESSAGE;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    setExisting(null);

    const parsed = NewDropletSchema.safeParse({
      name,
      type: type || undefined,
    });
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors({ name: fieldErrors.name?.[0], type: fieldErrors.type?.[0] });
      if (fieldErrors.name) nameRef.current?.focus();
      else firstTypeRef.current?.focus();
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const res = await createDroplet(parsed.data);
      if (res.ok) {
        router.push(`/draft/d/${res.data.attributes.slug}`);
        return;
      }
      if (res.error?.includes("This attribute must be unique (name)")) {
        setErrors({ name: await describeDuplicate(parsed.data.name) });
        nameRef.current?.focus();
      } else {
        setFormError(res.error ?? "Could not create the droplet.");
      }
    } catch {
      setFormError("Could not create the droplet.");
    }
    setPending(false);
  }

  const nameError = errors.name;
  const typeError = errors.type;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="New droplet"
      description="Start a draft. You can change everything else on the draft screen."
      returnFocusRef={returnFocusRef}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? "Creating…" : "Create draft"}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-droplet-name">Name</Label>
          <Input
            id="new-droplet-name"
            ref={nameRef}
            value={name}
            autoComplete="off"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "new-droplet-name-error" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setExisting(null);
              setErrors((prev) => ({ ...prev, name: undefined }));
              setFormError(null);
            }}
          />
          {nameError && (
            <p
              id="new-droplet-name-error"
              className="text-sm text-red-600 dark:text-red-400"
            >
              {nameError}
              {existing && (
                <>
                  {" "}
                  <Link
                    href={`/d/${existing.slug}`}
                    className="underline hover:no-underline"
                  >
                    View &quot;{existing.name}&quot;
                  </Link>
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label id="new-droplet-type-label">Type</Label>
          <RadioGroup
            value={type}
            aria-labelledby="new-droplet-type-label"
            aria-invalid={typeError ? true : undefined}
            aria-describedby={typeError ? "new-droplet-type-error" : undefined}
            onValueChange={(v) => {
              setType(v);
              setErrors((prev) => ({ ...prev, type: undefined }));
              setFormError(null);
            }}
          >
            {typeOptions.map((option, i) => {
              const id = `new-droplet-type-${option.value}`;
              const hint = DROPLET_TYPES.find(
                (t) => t.name === option.label,
              )?.description;
              return (
                <div key={option.value} className="flex items-start gap-3">
                  <RadioGroupItem
                    id={id}
                    value={option.value}
                    ref={i === 0 ? firstTypeRef : undefined}
                    className="mt-0.5"
                  />
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={id}>{option.label}</Label>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {hint}
                    </p>
                  </div>
                </div>
              );
            })}
          </RadioGroup>
          {typeError && (
            <p
              id="new-droplet-type-error"
              className="text-sm text-red-600 dark:text-red-400"
            >
              {typeError}
            </p>
          )}
        </div>

        {formError && (
          <div role="alert" className="text-sm text-red-600 dark:text-red-400">
            {formError}
          </div>
        )}
      </form>
    </ResponsiveDialog>
  );
}
