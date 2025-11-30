import { z } from 'zod';

// OCPP Message Types
export enum MessageType {
  CALL = 2,
  CALLRESULT = 3,
  CALLERROR = 4,
}

// OCPP Actions
export enum Action {
  BOOT_NOTIFICATION = 'BootNotification',
  HEARTBEAT = 'Heartbeat',
  STATUS_NOTIFICATION = 'StatusNotification',
  START_TRANSACTION = 'StartTransaction',
  STOP_TRANSACTION = 'StopTransaction',
  METER_VALUES = 'MeterValues',
  AUTHORIZE = 'Authorize',
}

// OCPP Enums
export enum ChargePointStatus {
  AVAILABLE = 'Available',
  PREPARING = 'Preparing',
  CHARGING = 'Charging',
  SUSPENDED_EVSE = 'SuspendedEVSE',
  SUSPENDED_EV = 'SuspendedEV',
  FINISHING = 'Finishing',
  RESERVED = 'Reserved',
  UNAVAILABLE = 'Unavailable',
  FAULTED = 'Faulted',
}

export enum ChargePointErrorCode {
  CONNECTOR_LOCK_FAILURE = 'ConnectorLockFailure',
  EV_COMMUNICATION_ERROR = 'EVCommunicationError',
  GROUND_FAILURE = 'GroundFailure',
  HIGH_TEMPERATURE = 'HighTemperature',
  INTERNAL_ERROR = 'InternalError',
  LOCAL_LIST_CONFLICT = 'LocalListConflict',
  NO_ERROR = 'NoError',
  OTHER_ERROR = 'OtherError',
  OVER_CURRENT_FAILURE = 'OverCurrentFailure',
  OVER_VOLTAGE = 'OverVoltage',
  POWER_METER_FAILURE = 'PowerMeterFailure',
  POWER_SWITCH_FAILURE = 'PowerSwitchFailure',
  READER_FAILURE = 'ReaderFailure',
  RESET_FAILURE = 'ResetFailure',
  UNDER_VOLTAGE = 'UnderVoltage',
  WEAK_SIGNAL = 'WeakSignal',
}

export enum RegistrationStatus {
  ACCEPTED = 'Accepted',
  PENDING = 'Pending',
  REJECTED = 'Rejected',
}

export enum Reason {
  EMERGENCY_STOP = 'EmergencyStop',
  EV_DISCONNECTED = 'EVDisconnected',
  HARD_RESET = 'HardReset',
  LOCAL = 'Local',
  OTHER = 'Other',
  POWER_LOSS = 'PowerLoss',
  REBOOT = 'Reboot',
  REMOTE = 'Remote',
  SOFT_RESET = 'SoftReset',
  UNLOCK_COMMAND = 'UnlockCommand',
  DE_AUTHORIZED = 'DeAuthorized',
}

export enum Measurand {
  ENERGY_ACTIVE_EXPORT_REGISTER = 'Energy.Active.Export.Register',
  ENERGY_ACTIVE_IMPORT_REGISTER = 'Energy.Active.Import.Register',
  ENERGY_REACTIVE_EXPORT_REGISTER = 'Energy.Reactive.Export.Register',
  ENERGY_REACTIVE_IMPORT_REGISTER = 'Energy.Reactive.Import.Register',
  ENERGY_ACTIVE_EXPORT_INTERVAL = 'Energy.Active.Export.Interval',
  ENERGY_ACTIVE_IMPORT_INTERVAL = 'Energy.Active.Import.Interval',
  ENERGY_REACTIVE_EXPORT_INTERVAL = 'Energy.Reactive.Export.Interval',
  ENERGY_REACTIVE_IMPORT_INTERVAL = 'Energy.Reactive.Import.Interval',
  POWER_ACTIVE_EXPORT = 'Power.Active.Export',
  POWER_ACTIVE_IMPORT = 'Power.Active.Import',
  POWER_OFFERED = 'Power.Offered',
  POWER_REACTIVE_EXPORT = 'Power.Reactive.Export',
  POWER_REACTIVE_IMPORT = 'Power.Reactive.Import',
  POWER_FACTOR = 'Power.Factor',
  CURRENT_IMPORT = 'Current.Import',
  CURRENT_EXPORT = 'Current.Export',
  CURRENT_OFFERED = 'Current.Offered',
  VOLTAGE = 'Voltage',
  FREQUENCY = 'Frequency',
  TEMPERATURE = 'Temperature',
  SOC = 'SoC',
  RPM = 'RPM',
}

export enum ReadingContext {
  INTERRUPTION_BEGIN = 'Interruption.Begin',
  INTERRUPTION_END = 'Interruption.End',
  SAMPLE_CLOCK = 'Sample.Clock',
  SAMPLE_PERIODIC = 'Sample.Periodic',
  TRANSACTION_BEGIN = 'Transaction.Begin',
  TRANSACTION_END = 'Transaction.End',
  TRIGGER = 'Trigger',
  OTHER = 'Other',
}

export enum ValueFormat {
  RAW = 'Raw',
  SIGNED_DATA = 'SignedData',
}

export enum UnitOfMeasure {
  WH = 'Wh',
  KWH = 'kWh',
  VARH = 'varh',
  KVARH = 'kvarh',
  W = 'W',
  KW = 'kW',
  VA = 'VA',
  KVA = 'kVA',
  VAR = 'var',
  KVAR = 'kvar',
  A = 'A',
  V = 'V',
  K = 'K',
  CELSIUS = 'Celsius',
  FAHRENHEIT = 'Fahrenheit',
  PERCENT = 'Percent',
}

export enum Location {
  INLET = 'Inlet',
  OUTLET = 'Outlet',
  BODY = 'Body',
  CABLE = 'Cable',
  EV = 'EV',
}

export enum Phase {
  L1 = 'L1',
  L2 = 'L2',
  L3 = 'L3',
  N = 'N',
  L1_N = 'L1-N',
  L2_N = 'L2-N',
  L3_N = 'L3-N',
  L1_L2 = 'L1-L2',
  L2_L3 = 'L2-L3',
  L3_L1 = 'L3-L1',
}

export enum AuthorizationStatus {
  ACCEPTED = 'Accepted',
  BLOCKED = 'Blocked',
  EXPIRED = 'Expired',
  INVALID = 'Invalid',
  CONCURRENT_TX = 'ConcurrentTx',
}

// Base OCPP Message
export const OCPPMessageSchema = z.union([
  z.tuple([z.literal(MessageType.CALL), z.string(), z.string(), z.record(z.unknown())]),
  z.tuple([z.literal(MessageType.CALLRESULT), z.string(), z.record(z.unknown())]),
  z.tuple([z.literal(MessageType.CALLERROR), z.string(), z.string(), z.string(), z.record(z.unknown())]),
]);

export type OCPPMessage = z.infer<typeof OCPPMessageSchema>;

// BootNotification
export const BootNotificationRequestSchema = z.object({
  chargePointVendor: z.string().max(20),
  chargePointModel: z.string().max(20),
  chargePointSerialNumber: z.string().max(25).optional(),
  chargeBoxSerialNumber: z.string().max(25).optional(),
  firmwareVersion: z.string().max(50).optional(),
  iccid: z.string().max(20).optional(),
  imsi: z.string().max(20).optional(),
  meterType: z.string().max(25).optional(),
  meterSerialNumber: z.string().max(25).optional(),
});

export const BootNotificationResponseSchema = z.object({
  status: z.nativeEnum(RegistrationStatus),
  currentTime: z.string(),
  interval: z.number().int(),
});

export type BootNotificationRequest = z.infer<typeof BootNotificationRequestSchema>;
export type BootNotificationResponse = z.infer<typeof BootNotificationResponseSchema>;

// Heartbeat
export const HeartbeatRequestSchema = z.object({});

export const HeartbeatResponseSchema = z.object({
  currentTime: z.string(),
});

export type HeartbeatRequest = z.infer<typeof HeartbeatRequestSchema>;
export type HeartbeatResponse = z.infer<typeof HeartbeatResponseSchema>;

// StatusNotification
export const StatusNotificationRequestSchema = z.object({
  connectorId: z.number().int().min(0),
  errorCode: z.nativeEnum(ChargePointErrorCode),
  status: z.nativeEnum(ChargePointStatus),
  info: z.string().max(50).optional(),
  timestamp: z.string().optional(),
  vendorId: z.string().max(255).optional(),
  vendorErrorCode: z.string().max(50).optional(),
});

export const StatusNotificationResponseSchema = z.object({});

export type StatusNotificationRequest = z.infer<typeof StatusNotificationRequestSchema>;
export type StatusNotificationResponse = z.infer<typeof StatusNotificationResponseSchema>;

// StartTransaction
export const StartTransactionRequestSchema = z.object({
  connectorId: z.number().int().min(1),
  idTag: z.string().max(20),
  meterStart: z.number().int(),
  timestamp: z.string(),
  reservationId: z.number().int().optional(),
});

export const StartTransactionResponseSchema = z.object({
  transactionId: z.number().int(),
  idTagInfo: z.object({
    status: z.nativeEnum(AuthorizationStatus),
    expiryDate: z.string().optional(),
    parentIdTag: z.string().max(20).optional(),
  }),
});

export type StartTransactionRequest = z.infer<typeof StartTransactionRequestSchema>;
export type StartTransactionResponse = z.infer<typeof StartTransactionResponseSchema>;

// StopTransaction
export const StopTransactionRequestSchema = z.object({
  transactionId: z.number().int(),
  idTag: z.string().max(20).optional(),
  meterStop: z.number().int(),
  timestamp: z.string(),
  reason: z.nativeEnum(Reason).optional(),
  transactionData: z.array(z.unknown()).optional(),
});

export const StopTransactionResponseSchema = z.object({
  idTagInfo: z.object({
    status: z.nativeEnum(AuthorizationStatus),
    expiryDate: z.string().optional(),
    parentIdTag: z.string().max(20).optional(),
  }).optional(),
});

export type StopTransactionRequest = z.infer<typeof StopTransactionRequestSchema>;
export type StopTransactionResponse = z.infer<typeof StopTransactionResponseSchema>;

// MeterValues
export const SampledValueSchema = z.object({
  value: z.string(),
  context: z.nativeEnum(ReadingContext).optional(),
  format: z.nativeEnum(ValueFormat).optional(),
  measurand: z.nativeEnum(Measurand).optional(),
  phase: z.nativeEnum(Phase).nullish(), // Allow null, undefined, or valid phase value
  location: z.nativeEnum(Location).optional(),
  unit: z.nativeEnum(UnitOfMeasure).optional(),
});

export const MeterValueSchema = z.object({
  timestamp: z.string(),
  sampledValue: z.array(SampledValueSchema).min(1),
});

export const MeterValuesRequestSchema = z.object({
  connectorId: z.number().int().min(0),
  transactionId: z.number().int().optional(),
  meterValue: z.array(MeterValueSchema).min(1),
});

export const MeterValuesResponseSchema = z.object({});

export type SampledValue = z.infer<typeof SampledValueSchema>;
export type MeterValue = z.infer<typeof MeterValueSchema>;
export type MeterValuesRequest = z.infer<typeof MeterValuesRequestSchema>;
export type MeterValuesResponse = z.infer<typeof MeterValuesResponseSchema>;

// Authorize
export const AuthorizeRequestSchema = z.object({
  idTag: z.string().max(20),
});

export const AuthorizeResponseSchema = z.object({
  idTagInfo: z.object({
    status: z.nativeEnum(AuthorizationStatus),
    expiryDate: z.string().optional(),
    parentIdTag: z.string().max(20).optional(),
  }),
});

export type AuthorizeRequest = z.infer<typeof AuthorizeRequestSchema>;
export type AuthorizeResponse = z.infer<typeof AuthorizeResponseSchema>;

// Error codes
export enum OCPPErrorCode {
  NOT_IMPLEMENTED = 'NotImplemented',
  NOT_SUPPORTED = 'NotSupported',
  INTERNAL_ERROR = 'InternalError',
  PROTOCOL_ERROR = 'ProtocolError',
  SECURITY_ERROR = 'SecurityError',
  FORMATION_VIOLATION = 'FormationViolation',
  PROPERTY_CONSTRAINT_VIOLATION = 'PropertyConstraintViolation',
  OCCURRENCE_CONSTRAINT_VIOLATION = 'OccurrenceConstraintViolation',
  TYPE_CONSTRAINT_VIOLATION = 'TypeConstraintViolation',
  GENERIC_ERROR = 'GenericError',
}

