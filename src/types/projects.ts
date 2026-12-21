/** Project row from `/projects` (`APIProjectInfo`). */
export interface Project {
  id?: number;
  organisationId?: number;
  name?: string;
  description?: string;
  isAffirmed?: boolean;
  affirmed?: boolean;
  projectGroupId?: number;
  projectGroupName?: string;
  validFromDatetime?: string;
  validToDatetime?: string;
  mainProjectId?: number;
  /** Id of the project that replaces this one when an item is saved with it (0 = no replacement). */
  replaceByProjectId?: number;
  syncErplyUsers?: boolean;
  [key: string]: unknown;
}

/** Project group row from `/projects/groups` (`APIProjectGroupInfo`). */
export interface ProjectGroup {
  id?: number;
  organisationId?: number;
  name?: string;
  [key: string]: unknown;
}
