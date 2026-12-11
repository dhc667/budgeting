import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { useSignedInUser } from "../auth/session";
import { CategoriesCard } from "../categories/CategoriesCard";
import { ContributorsCard } from "../contributors/ContributorsCard";
import { displayNameOf, useUsers } from "../profile/profile-queries";
import { afterSuccess } from "../query-client";
import { Avatar } from "../ui/Avatar";
import { BackLink } from "../ui/BackLink";
import { Button } from "../ui/Button";
import { Card, EmptyState } from "../ui/Card";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ErrorText } from "../ui/ErrorText";
import { Field } from "../ui/Field";
import { submitWith, textField } from "../ui/forms";
import { ScreenLink, ScreenLinks } from "../ui/ScreenLinks";
import { SelectField } from "../ui/SelectField";
import { useNameField } from "../ui/name-field";
import { isPrivate, nameClashMessage, nameErrorMessage, spaceName } from "./space";
import { TargetSharesCard } from "./TargetSharesCard";
import {
  type Space,
  useAddMember,
  useDeleteSpace,
  useRemoveMember,
  useRenameSpace,
  useSpaces,
} from "./space-queries";

export function SpaceScreen() {
  const { t } = useTranslation();
  const { spaceId } = useParams();
  const { data: spaces } = useSpaces();
  if (!spaces) return null;
  const space = spaces.find(({ id }) => id === spaceId);
  if (!space) return <SpaceNotFound />;

  // Keyed so that another space's screen starts with fresh forms rather than this one's.
  return (
    <div key={space.id} className="flex max-w-xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <BackLink to="/spaces" place={t("spaces.title")} />
        <h1 className="text-2xl font-semibold">{spaceName(space, t)}</h1>
      </header>
      {isPrivate(space) ? (
        <>
          <p className="text-zinc-500">{t("spaces.privateExplained")}</p>
          <CategoriesCard spaceId={space.id} />
          <ActivityLink space={space} />
        </>
      ) : (
        <>
          <RenameForm space={space} />
          <MembersCard space={space} />
          <ContributorsCard spaceId={space.id} />
          <TargetSharesCard spaceId={space.id} />
          <CategoriesCard spaceId={space.id} />
          <ActivityLink space={space} />
          <DeleteCard space={space} />
        </>
      )}
    </div>
  );
}

export function SpaceNotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <EmptyState>{t("spaces.notFound")}</EmptyState>
      <Link to="/spaces" className="font-medium text-emerald-700 dark:text-emerald-400">
        {t("spaces.backToSpaces")}
      </Link>
    </div>
  );
}

function RenameForm({ space }: { space: Space }) {
  const { t } = useTranslation();
  const { data: spaces = [] } = useSpaces();
  const rename = useRenameSpace(space.id);
  const nameField = useNameField(space.name ?? "", rename.error);
  const nameError = nameClashMessage(
    nameField.name,
    { spaces, spaceId: space.id, refused: nameField.refused },
    t,
  );
  const save = (form: FormData) => {
    if (nameError) return;
    const name = textField(form, "name").trim();
    nameField.saving(name);
    rename.mutate(name);
  };
  const saveError = rename.error && nameErrorMessage(rename.error, t);
  return (
    <Card title={t("spaces.name")}>
      <form onSubmit={submitWith(save)} className="flex flex-col gap-4">
        <Field
          label={t("spaces.name")}
          name="name"
          defaultValue={space.name ?? ""}
          onChange={(event) => nameField.setName(event.target.value)}
          error={nameError}
          required
        />
        {saveError && <ErrorText>{saveError}</ErrorText>}
        {rename.isSuccess && <p className="text-sm text-emerald-600">{t("spaces.saved")}</p>}
        <Button type="submit" disabled={rename.isPending} className="self-start">
          {t("spaces.rename")}
        </Button>
      </form>
    </Card>
  );
}

function MembersCard({ space }: { space: Space }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const me = useSignedInUser();
  const { data: users = [] } = useUsers();
  const remove = useRemoveMember();
  const nameOf = (userId: string) => displayNameOf(users, userId) ?? "";
  const canLeave = space.members.length > 1;
  const leave = (membershipId: string) =>
    afterSuccess(remove.mutateAsync(membershipId), () => navigate("/spaces"));

  return (
    <Card title={t("spaces.members.title")}>
      <ul className="flex flex-col gap-2">
        {space.members.map((member) => (
          <li key={member.id} className="flex min-h-11 items-center gap-3">
            <Avatar name={nameOf(member.user_id)} />
            <span className="flex-1 truncate">
              {member.user_id === me.id
                ? t("spaces.members.you", { name: nameOf(member.user_id) })
                : nameOf(member.user_id)}
            </span>
            {member.user_id !== me.id ? (
              <Button
                variant="secondary"
                disabled={remove.isPending}
                onClick={() => remove.mutate(member.id)}
                aria-label={t("spaces.members.removeNamed", { name: nameOf(member.user_id) })}
              >
                {t("spaces.members.remove")}
              </Button>
            ) : (
              canLeave && (
                <Button
                  variant="secondary"
                  disabled={remove.isPending}
                  onClick={() => leave(member.id)}
                >
                  {t("spaces.members.leave")}
                </Button>
              )
            )}
          </li>
        ))}
      </ul>
      {!canLeave && <p className="text-sm text-zinc-500">{t("spaces.members.lastMember")}</p>}
      {remove.error && <ErrorText>{t("spaces.errors.saveFailed")}</ErrorText>}
      <AddMemberForm space={space} />
    </Card>
  );
}

function AddMemberForm({ space }: { space: Space }) {
  const { t } = useTranslation();
  const { data: users = [] } = useUsers();
  const add = useAddMember(space.id);
  const outsiders = users.filter(({ id }) => !space.members.some(({ user_id }) => user_id === id));
  if (outsiders.length === 0) return null;

  return (
    <form
      onSubmit={submitWith((form) => add.mutate(textField(form, "user")))}
      className="flex flex-col gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800"
    >
      <SelectField label={t("spaces.members.add")} name="user">
        {outsiders.map((user) => (
          <option key={user.id} value={user.id}>
            {user.display_name}
          </option>
        ))}
      </SelectField>
      {add.error && <ErrorText>{t("spaces.errors.saveFailed")}</ErrorText>}
      <Button type="submit" variant="secondary" disabled={add.isPending} className="self-start">
        {t("spaces.members.addSubmit")}
      </Button>
    </form>
  );
}

function ActivityLink({ space }: { space: Space }) {
  const { t } = useTranslation();
  return (
    <ScreenLinks label={spaceName(space, t)}>
      <ScreenLink to={`/spaces/${space.id}/activity`} label={t("activity.title")} />
    </ScreenLinks>
  );
}

function DeleteCard({ space }: { space: Space }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const deleteSpace = useDeleteSpace(space.id);
  const confirm = () => afterSuccess(deleteSpace.mutateAsync(), () => navigate("/spaces"));

  return (
    <Card title={t("spaces.delete.title")}>
      <p className="text-sm text-zinc-500">{t("spaces.delete.explained")}</p>
      <Button variant="secondary" className="self-start" onClick={() => setConfirming(true)}>
        {t("spaces.delete.submit")}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t("spaces.delete.confirmTitle", { name: spaceName(space, t) })}
        confirmLabel={t("spaces.delete.confirm")}
        danger
        pending={deleteSpace.isPending}
        onConfirm={confirm}
        onCancel={() => {
          deleteSpace.reset();
          setConfirming(false);
        }}
      >
        {deleteSpace.error && <ErrorText>{t("spaces.errors.deleteFailed")}</ErrorText>}
      </ConfirmDialog>
    </Card>
  );
}
