const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const envFile = fs.readFileSync('.env.local', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) env[match[1]] = match[2].trim();
});

const supabase = createClient(env['NEXT_PUBLIC_SUPABASE_URL'], env['NEXT_PUBLIC_SUPABASE_ANON_KEY']);

async function getSchema(tableName) {
  const { data, error } = await supabase.from(tableName).select('*').limit(1);
  if (error) {
    console.log(`Error getting schema for ${tableName}:`, error.message);
    return;
  }
  console.log(`Schema for ${tableName}:`);
  if (data && data.length > 0) {
    console.log(Object.keys(data[0]));
  } else {
    console.log(`Table ${tableName} is empty, could not infer schema via select.`);
  }
}

async function run() {
  await getSchema('requests');
  await getSchema('donors');
  await getSchema('users');
  await getSchema('notifications');
}
run();
