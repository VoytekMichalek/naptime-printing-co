for(const key of ['SITE_URL','INTERNAL_API_URL','REVALIDATION_SECRET'])if(!process.env[key])throw new Error('Missing configuration: '+key);
for(const key of ['SITE_URL','INTERNAL_API_URL'])if(!/^https?:$/.test(new URL(process.env[key]).protocol))throw new Error('Invalid configuration: '+key);
if(process.env.REVALIDATION_SECRET.length<32||/replace.with|placeholder|change.?me|local.only|example/i.test(process.env.REVALIDATION_SECRET))throw new Error('Invalid configuration: REVALIDATION_SECRET');
await import('../apps/site/server.js');
