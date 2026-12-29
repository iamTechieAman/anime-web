import test from 'node:test';
import assert from 'node:assert/strict';
import * as jose from 'jose';
import { signToken, verifyToken } from '../src/lib/auth.ts';
import { loginSchema, registerSchema, watchHistorySchema, pushSubscriptionSchema, isAllowedPushEndpoint } from '../src/lib/account-input.ts';
import { assertSameOrigin, readJson, isRateLimited } from '../src/lib/security.ts';
import { allowedMetadataImage, isRasterImage } from '../src/lib/metadata-image.ts';

test('missing or weak JWT secret fails closed and legacy default rejected', async () => {
    const former = process.env.JWT_SECRET;
    const claims = {userId:'a'.repeat(24),email:'test@example.com',role:'user'};
    try {
        for (const secret of ['', 'short', 'toon-player-super-secret-key-change-me']) {
            process.env.JWT_SECRET = secret;
            await assert.rejects(signToken(claims));
            assert.equal(await verifyToken('malformed'), null);
        }
        process.env.JWT_SECRET = 'r'.repeat(48);
        assert.deepEqual(await verifyToken(await signToken(claims)), claims);
        assert.equal(await verifyToken(await new jose.SignJWT({...claims, role:'unknown'}).setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode(process.env.JWT_SECRET))), null);
        assert.equal(await verifyToken(await new jose.SignJWT(claims).setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('z'.repeat(48)))), null);
    } finally { if (former === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = former; }
});
test('bounded validated account fields and no password normalization', () => {
    assert.equal(loginSchema.parse({email:' Test@EXAMPLE.com ',password:'a B$'}).password, 'a B$');
    assert.equal(loginSchema.safeParse({email:{$ne:null}, password:'a'}).success,false);
    assert.equal(registerSchema.safeParse({name:'name',email:'a@b.com',password:'A1'+'é'.repeat(40)}).success,false);
    assert.equal(watchHistorySchema.safeParse({id:{$ne:null}}).success,false);
});
test('cross-origin mutation cannot pass even absent user-agent', async () => {
    const request = new Request('https://site.test/api/user/history',{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'});
    assert.throws(()=>assertSameOrigin(request), {status:403});
    await assert.rejects(readJson(request), {status:403});
});
test('invalid content type and oversized bodies are rejected', async () => {
    await assert.rejects(readJson(new Request('https://example.com',{method:'POST',body:'{}'})),{status:415});
    await assert.rejects(readJson(new Request('https://example.com',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({s:'x'.repeat(100)})}),20),{status:413});
    assert.deepEqual(await readJson(new Request('https://example.com',{method:'POST',headers:{'content-type':'application/json'},body:'{"x":1}'})),{x:1});
});
test('local quotas count and deny excess without trusting user fields', () => {
    const key='test:'+Math.random();
    assert.equal(isRateLimited(key,2),false); assert.equal(isRateLimited(key,2),false);assert.equal(isRateLimited(key,2),true);
});
test('push endpoints reject impostors, arbitrary network, and credentials', () => {
    for (const input of ['https://fcm.googleapis.com.evil.test/send/a','https://127.0.0.1/a','https://fcm.googleapis.com@evil.test/a','http://fcm.googleapis.com/send/a','https://fcm.googleapis.com:3000/a']) assert.equal(isAllowedPushEndpoint(input),false);
    assert.equal(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/a'),true);
    assert.equal(pushSubscriptionSchema.safeParse({endpoint:'https://fcm.googleapis.com/fcm/send/a',keys:{p256dh:'a',auth:'b'}}).success,false);
});
test('metadata URL checks exact HTTPS allowlist; prohibit active content', () => {
    for(const input of ['https://image.tmdb.org.evil.test/x','http://image.tmdb.org/x','https://image.tmdb.org@evil.test/x','https://169.254.169.254/x','https://image.tmdb.org:9999/x','https://image.tmdb.org/x#bad']) assert.equal(allowedMetadataImage(input),null);
    assert.equal(allowedMetadataImage('https://image.tmdb.org/t/p/w500/x.png')?.hostname,'image.tmdb.org');
    assert.equal(isRasterImage('image/png',new TextEncoder().encode('<html>')),false);
    assert.equal(isRasterImage('image/svg+xml',new TextEncoder().encode('<svg>')),false);
    assert.equal(isRasterImage('image/png',new Uint8Array([137,80,78,71,13,10,26,10])),true);
});

import { isSafeExternalUrl, isSafeLinkUrl, sanitizeObject } from '../src/lib/sanitizer.ts';
import { requireServiceToken } from '../src/lib/security.ts';

test('legacy URL and object utilities reject unsafe URL forms and prototype keys', () => {
    for (const input of ['javascript:alert(1)', 'java\tscript:alert(1)', '//evil.test', '/\\evil.test', 'data:text/html,evil']) assert.equal(isSafeLinkUrl(input), false);
    assert.equal(isSafeLinkUrl('/docs'), true);
    assert.equal(isSafeExternalUrl('https://[::1]/'), false);
    assert.equal(isSafeExternalUrl('https://2130706433/'), false);
    assert.equal(isSafeExternalUrl('https://foo.internal./'), false);
    assert.equal(Object.hasOwn(sanitizeObject(JSON.parse('{"__proto__":{"bad":true}}')), '__proto__'), false);
});
test('administrative secret is configured explicitly and wrong token denied', () => {
    const make = token => new Request('https://example.com', {headers:{authorization:'Bearer '+token}});
    assert.throws(()=>requireServiceToken(make('x'),undefined),{status:503});
    assert.throws(()=>requireServiceToken(make('x'),'a'.repeat(32)),{status:401});
    assert.doesNotThrow(()=>requireServiceToken(make('a'.repeat(32)),'a'.repeat(32)));
});

import { validClerkPublishableKey, isClerkServerConfigured, getClerkPublishableKey } from '../src/lib/clerkConfig.ts';
test('optional Clerk requires non-placeholder key pair, never generates a fake key', () => {
    const key = 'pk_test_' + btoa('valid-account.clerk.accounts.dev$');
    const fake = 'pk_test_' + btoa('none.clerk.accounts.dev$');
    for (const candidate of [undefined, '', 'pk_test_placeholder', fake, 'pk_test_bad']) assert.equal(validClerkPublishableKey(candidate),false);
    assert.equal(validClerkPublishableKey(key),true);
    const oldPublic = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, oldSecret = process.env.CLERK_SECRET_KEY;
    try {
        delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;delete process.env.CLERK_SECRET_KEY;
        assert.equal(getClerkPublishableKey(),undefined);assert.equal(isClerkServerConfigured(),false);
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=key;
        assert.equal(isClerkServerConfigured(),false);
        process.env.CLERK_SECRET_KEY='sk_live_'+'x'.repeat(40);
        assert.equal(isClerkServerConfigured(),false);
        process.env.CLERK_SECRET_KEY='sk_test_'+'x'.repeat(40);
        assert.equal(isClerkServerConfigured(),true);
    } finally {
        if(oldPublic === undefined) delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=oldPublic;
        if(oldSecret === undefined) delete process.env.CLERK_SECRET_KEY; else process.env.CLERK_SECRET_KEY=oldSecret;
    }
});
