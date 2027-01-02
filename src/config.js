import convict from 'convict';

const config = convict({
  env: {
    doc: 'The application environment',
    format: ['production', 'development', 'test', 'local', 'ci'],
    default: 'development',
    env: 'NODE_ENV',
    arg: 'node_env',
  },
  mode: {
    doc: 'mode of the service',
    format: ['server'],
    default: 'server',
    env: 'MODE',
    arg: 'mode',
  },
  port: {
    doc: 'port of the service',
    format: Number,
    default: 8888,
    env: 'PORT',
    arg: 'port',
  },
  debug: {
    doc: 'show verbose logging',
    format: Boolean,
    default: false,
    env: 'DEBUG',
    arg: 'debug',
  },
  disableHttpsUpgrade: {
    doc: 'disable CSP upgrade-insecure-requests for local or offline HTTP serving',
    format: Boolean,
    default: false,
    env: 'DISABLE_HTTPS_UPGRADE',
    arg: 'disable_https_upgrade',
  },
  corsOrigin: {
    doc: 'origin allowed to call the API from another host; empty keeps the API same-origin only',
    format: String,
    default: '',
    env: 'CORS_ORIGIN',
    arg: 'cors_origin',
  },
  enablePipelineDoc: {
    doc: 'allow /pipeline explainer doc in self-hosted local Docker environments',
    format: Boolean,
    default: false,
    env: 'ENABLE_PIPELINE_DOC',
    arg: 'enable_pipeline_doc',
  },
  autoSyncLocalDump: {
    doc: 'automatically reconcile local/Docker MongoDB from data/local-dump/latest when manifest changes',
    format: Boolean,
    default: false,
    env: 'AUTO_SYNC_LOCAL_DUMP',
    arg: 'auto_sync_local_dump',
  },
  serviceName: {
    doc: 'set service name',
    format: ['feather-base', ''],
    default: '',
    env: 'SERVICE_NAME',
    arg: 'service_name',
  },
  database: {
    mongo: {
      doc: 'mongo connection string',
      format: String,
      default: '',
      env: 'MONGO_DB',
      arg: 'mongo_db',
    },
  },
});

config.validate({ allowed: 'strict' });

export default config;
