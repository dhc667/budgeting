import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { isPrivate, spaceName } from "../spaces/space";
import { SpaceNotFound } from "../spaces/SpaceScreen";
import { useSpaces } from "../spaces/space-queries";
import { BackLink } from "../ui/BackLink";
import { Card } from "../ui/Card";
import { useCreateContributor } from "./contributor-queries";
import { ContributorForm } from "./ContributorForm";

export function NewContributorScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { spaceId = "" } = useParams();
  const { data: spaces } = useSpaces();
  const createContributor = useCreateContributor();
  if (!spaces) return null;
  const space = spaces.find(({ id }) => id === spaceId);
  if (!space || isPrivate(space)) return <SpaceNotFound />;

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <BackLink to={`/spaces/${space.id}`} place={spaceName(space, t)} />
        <h1 className="text-2xl font-semibold">{t("contributors.new.title")}</h1>
      </header>
      <Card title={t("contributors.details")}>
        <ContributorForm
          spaceId={space.id}
          initial={{ name: "", color: "slate" }}
          submitLabel={t("contributors.new.submit")}
          mutation={createContributor}
          onSave={(details) =>
            createContributor.mutate(
              { ...details, spaceId: space.id },
              { onSuccess: (id) => void navigate(`/contributors/${id}`) },
            )
          }
        />
      </Card>
    </div>
  );
}
