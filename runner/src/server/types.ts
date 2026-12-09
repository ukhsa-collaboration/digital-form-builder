import yar from "@hapi/yar";
import {
  Request,
  ResponseToolkit,
  Server,
  ResponseObject,
  Lifecycle,
} from "@hapi/hapi";
import { Logger } from "pino";

import { RateOptions } from "./plugins/rateLimit";
import {
  AddressLookupService,
  CacheService,
  ExitService,
  FormSecurityService,
  MagicLinkCacheService,
  NotifyService,
  PayService,
  StatusService,
  UploadService,
  WebhookService,
  TrustPaymentsService,
} from "./services";
import { QueueStatusService } from "server/services/queueStatusService";
import { QueueService } from "./services/QueueService";
import { FormModel } from "server/plugins/engine/models";
import { JsonApiIntegrationWithMsal } from "./services/jsonApiIntegrationWithMsal";
import { RiskReportApiService } from "./services/riskReportApiService";
import { GasTestKitApiService } from "./services/gasTestKitApiService";
import { HookModel, HookState } from "server/services/hooks/types";

type Services = (services: string[]) => {
  cacheService: CacheService;
  magicLinkCacheService: MagicLinkCacheService;
  notifyService: NotifyService;
  payService: PayService;
  uploadService: UploadService;
  webhookService: WebhookService;
  statusService: StatusService;
  queueService: QueueService;
  queueStatusService: QueueStatusService;
  exitService: ExitService;
  formSecurityService: FormSecurityService;
  addressLookupService: AddressLookupService;
  trustPaymentsService: TrustPaymentsService;
};

type KnownServicesMap = ReturnType<Services> & {
  jsonApiIntegrationWithMsal: JsonApiIntegrationWithMsal;
  riskReportApiService: RiskReportApiService;
  gasTestKitApiService: GasTestKitApiService;
};

export type RouteConfig = {
  rateOptions?: RateOptions;
  formFileName?: string;
  formFilePath?: string;
  enforceCsrf?: boolean;
};

declare module "@hapi/hapi" {
  // Here we are decorating Hapi interface types with
  // props from plugins which doesn't export @types
  interface Request {
    services: Services; // plugin schmervice
    service: {
      getName(name: string): string;
      getServices<K extends keyof KnownServicesMap>(
        ...services: K[]
      ): Pick<KnownServicesMap, K>;
    };
    hook: {
      // plugin hooks
      run<
        TReturn = void,
        TState extends HookState = HookState,
        TEvent = undefined
      >(
        hookName: string,
        context: { model: HookModel; state?: TState; event?: TEvent }
      ): Promise<TReturn>;
    };
    i18n: {
      // plugin locale
      setLocale(lang: string): void;
      getLocale(request: Request): void;
      getDefaultLocale(): string;
      getLocales(): string[];
    };
    logger: Logger;
    yar: yar.Yar;
  }

  interface Response {}

  interface PluginProperties {
    crumb: {
      generate?: (request: Request, h: ResponseToolkit) => string;
    };
  }

  interface ServerApplicationState {
    forms: { [key: string]: FormModel };
  }

  interface Server {
    logger: Logger;
    services: Services; // plugin schmervice
    registerService: (services: any[]) => void; // plugin schmervice
    yar: yar.ServerYar;
  }

  interface ResponseToolkit {
    view: (viewName: string, data?: { [prop: string]: any }) => any; // plugin view
  }

  interface RequestApplicationState {
    location: string;
  }
}

export type HapiRequest = Request;
export type HapiResponseToolkit = ResponseToolkit;
export type HapiLifecycleMethod = Lifecycle.Method;
export type HapiServer = Server;
export type HapiResponseObject = ResponseObject;
