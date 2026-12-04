import { AiCall } from "./ai-call.entity";
import { Background } from "./background.entity";
import { CatalogImage } from "./catalog-image.entity";
import { CatalogItem } from "./catalog-item.entity";
import { Color } from "./color.entity";
import { CreditPackage } from "./credit-package.entity";
import { CreditPayment } from "./credit-payment.entity";
import { Generation } from "./generation.entity";
import { ModelPose } from "./model-pose.entity";
import { Model } from "./model.entity";
import { OutboxRecord } from "./outbox-record.entity";
import { Pose } from "./pose.entity";
import { Setting } from "./setting.entity";
import { User } from "./user.entity";
import { WalletTransaction } from "./wallet-transaction.entity";
import { Wallet } from "./wallet.entity";

/** Every entity. The Nest runtime and the migration CLI both register this list. */
export const ENTITIES = [
  User,
  Model,
  Pose,
  Background,
  CatalogItem,
  CatalogImage,
  OutboxRecord,
  Generation,
  Wallet,
  WalletTransaction,
  CreditPackage,
  CreditPayment,
  Setting,
  AiCall,
  Color,
  ModelPose,
];
