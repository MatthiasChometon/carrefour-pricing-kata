import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Role } from '../../../domain/account/role.ts';
import { ProblemDetailsDto } from '../../../../shared/application/http/problem-details/problem-document/problem-details.dto.ts';
import { ROLES_KEY } from './roles-metadata.constants.ts';

/** Restricts a controller or a route to the given roles (any of them). */
export const Roles = (...roles: [Role, ...Role[]]): MethodDecorator & ClassDecorator =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ type: ProblemDetailsDto, description: 'Missing or invalid token.' }),
    ApiForbiddenResponse({
      type: ProblemDetailsDto,
      description: `Requires: ${roles.join(', ')}.`,
    }),
  );
