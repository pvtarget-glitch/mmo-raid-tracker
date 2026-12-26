<template>
	<div class="login-page">
		<div class="login-card">
			<div class="login-logo">MMO_</div>
			<h1>RAID TRACKER</h1>
			<p class="login-sub">{{ $t('MMORPG RAID BOSS DASHBOARD') }}</p>
			<a href="/api/auth/login" class="discord-btn">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M13 4h7v16h-7M3 12h12m-5-5 5 5-5 5" stroke-linecap="round" stroke-linejoin="round"/></svg>
				{{ $t('LOGIN WITH DISCORD') }}
			</a><p class="login-sub">v{{ $version }}</p>
		</div>
	</div>
</template>

<style scoped>
.login-page {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 100vh;
	background: var(--bg-root);
}

.login-card {
	text-align: center;
	max-width: 420px;
	width: 100%;
	padding: 48px 40px;
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	box-shadow: 10px 10px 0px rgba(255, 255, 0, 0.2);
}

.login-logo {
	font-family: var(--font-display);
	font-size: 3rem;
	font-weight: 900;
	color: var(--yellow);
	line-height: 1;
	margin-bottom: 4px;
}

h1 {
	font-size: 1.4rem;
	color: var(--text-primary);
	margin-bottom: 4px;
	letter-spacing: 0.1em;
}

.login-sub {
	color: var(--text-muted);
	margin-bottom: 32px;
	font-size: 0.75rem;
	letter-spacing: 0.15em;
}

.discord-btn {
	display: inline-flex;
	align-items: center;
	gap: 10px;
	padding: 14px 32px;
	border: var(--border-w) solid var(--discord-blurple);
	background: var(--discord-blurple);
	color: var(--white);
	font-family: var(--font-mono);
	font-size: 0.85rem;
	font-weight: 700;
	cursor: pointer;
	transition: all 0.15s;
	letter-spacing: 0.08em;
	text-decoration: none;
	box-shadow: var(--shadow-offset) var(--shadow-offset) 0px rgba(88, 101, 242, 0.3);
}

.discord-btn:hover {
	transform: translate(-2px, -2px);
	box-shadow: 8px 8px 0px rgba(88, 101, 242, 0.4);
	color: var(--white);
}

.discord-btn:active {
	transform: translate(2px, 2px);
	box-shadow: 2px 2px 0px rgba(88, 101, 242, 0.2);
}

.discord-btn svg {
	width: 22px;
	height: 22px;
}
</style>
