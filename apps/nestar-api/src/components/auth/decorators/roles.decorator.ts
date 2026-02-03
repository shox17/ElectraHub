import { SetMetadata } from '@nestjs/common';
import { MemberType } from 'apps/nestar-api/src/libs/enums/member.enum';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: MemberType[]) => SetMetadata(ROLES_KEY, roles);
