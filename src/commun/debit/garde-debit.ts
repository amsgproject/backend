import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler';
import { error } from '../erreurs/catalogue-erreurs';

/** ThrottlerGuard adapté à GraphQL : la requête et la réponse HTTP sont dans le contexte GraphQL. */
@Injectable()
export class ThrottleGuard extends ThrottlerGuard {
  protected getRequestResponse(context: ExecutionContext) {
    if (context.getType<GqlContextType>() !== 'graphql') {
      return super.getRequestResponse(context);
    }
    const { req, res } = GqlExecutionContext.create(context).getContext<{
      req: Record<string, unknown>;
      res: Record<string, unknown>;
    }>();
    return { req, res };
  }

  protected throwThrottlingException(
    _contexte: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    throw error('TOO_MANY_REQUESTS', {
      retryInSeconds: detail.timeToBlockExpire || detail.timeToExpire,
    });
  }
}
