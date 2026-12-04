import {createPrivateKey,createPublicKey,sign} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';

const [mode,keyPath,claimPath]=process.argv.slice(2);
function stop(){process.stderr.write('Usage: node scripts/workforce-v10-preview-sign.mjs public <operator-key.pem> | sign <operator-key.pem> <reviewed-claim.json>\n');process.exit(2);}
if(!['public','sign'].includes(mode)||!keyPath||(mode==='sign'&&!claimPath))stop();
try {
 if((statSync(keyPath).mode&0o077)!==0)throw Error('private_file_mode');
 const key=createPrivateKey(readFileSync(keyPath));
 if(key.asymmetricKeyType!=='ed25519')throw Error('not_ed25519');
 if(mode==='public'){
  const pub=createPublicKey(key).export({format:'jwk'});
  if(pub.crv!=='Ed25519'||typeof pub.x!=='string')throw Error('unexpected_key_shape');
  process.stdout.write(pub.x+'\n');
 }else{
  const raw=readFileSync(claimPath);
  if(raw.length>2400)throw Error('claim_too_large');
  const claim=JSON.parse(raw);
  if(claim?.schema!=='p2tech-workforce-preview-run-v1')throw Error('claim_schema');
  const message=Buffer.from(JSON.stringify(claim)).toString('base64url');
  const signature=sign(null,Buffer.from(message),key).toString('base64url');
  process.stdout.write(message+'.'+signature+'\n');
 }
}catch{
 process.stderr.write('Could not sign: use a private-permission Ed25519 key and reviewed claim. No secret was printed.\n');
 process.exitCode=2;
}
