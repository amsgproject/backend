import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler';
import { erreur } from '../erreurs/catalogue-erreurs';

/** ThrottlerGuard adapté à GraphQL : la requête et la réponse HTTP sont dans le contexte GraphQL. */
@Injectable()
export class GardeDebit extends ThrottlerGuard {
  protected getRequestResponse(contexte: ExecutionContext) {
    if (contexte.getType<GqlContextType>() !== 'graphql') {
      return super.getRequestResponse(contexte);
    }
    const { req, res } = GqlExecutionContext.create(contexte).getContext<{
      req: Record<string, unknown>;
      res: Record<string, unknown>;
    }>();
    return { req, res };
  }

  protected throwThrottlingException(
    _contexte: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    throw erreur('TROP_DE_REQUETES', {
      reessayerDansSecondes: detail.timeToBlockExpire || detail.timeToExpire,
    });
  }
}
