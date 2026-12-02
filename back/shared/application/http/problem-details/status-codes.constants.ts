import { HttpStatus } from '@nestjs/common';

/** Plain numbers, comparable with the numeric status of a problem without enum gymnastics. */
export const STATUS_UNAUTHORIZED: number = HttpStatus.UNAUTHORIZED;

export const STATUS_INTERNAL_SERVER_ERROR: number = HttpStatus.INTERNAL_SERVER_ERROR;

export const STATUS_SERVICE_UNAVAILABLE: number = HttpStatus.SERVICE_UNAVAILABLE;
