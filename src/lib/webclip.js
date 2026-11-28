import crypto from 'crypto';

function escapeXml(txt = '') {
    return String(txt)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

// UUID estável por site: reinstalar o perfil substitui o anterior em vez de duplicar.
function uuidEstavel(texto) {
    const h = crypto.createHash('sha1').update(texto).digest('hex').toUpperCase();
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

// Gera o perfil .mobileconfig (Web Clip) que coloca o site na tela inicial do iPhone.
// iconPng: Buffer com um PNG (opcional; sem ele o iPhone usa uma miniatura do site).
export function buildWebClip({ id, name, url, iconPng }) {
    const nome = escapeXml(name);
    const idPerfil = `com.monex.webclip.${id}`;
    const iconXml = iconPng
        ? `<key>Icon</key>\n\t\t\t<data>${iconPng.toString('base64')}</data>`
        : '';

    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>PayloadContent</key>
	<array>
		<dict>
			<key>FullScreen</key>
			<true/>
			<key>IsRemovable</key>
			<true/>
			${iconXml}
			<key>Label</key>
			<string>${nome}</string>
			<key>PayloadDisplayName</key>
			<string>${nome}</string>
			<key>PayloadIdentifier</key>
			<string>${idPerfil}.clip</string>
			<key>PayloadType</key>
			<string>com.apple.webClip.managed</string>
			<key>PayloadUUID</key>
			<string>${uuidEstavel(`clip-${id}`)}</string>
			<key>PayloadVersion</key>
			<integer>1</integer>
			<key>Precomposed</key>
			<true/>
			<key>URL</key>
			<string>${escapeXml(url)}</string>
		</dict>
	</array>
	<key>PayloadDisplayName</key>
	<string>${nome}</string>
	<key>PayloadDescription</key>
	<string>Adiciona ${nome} na tela inicial</string>
	<key>PayloadIdentifier</key>
	<string>${idPerfil}</string>
	<key>PayloadOrganization</key>
	<string>Monex</string>
	<key>PayloadRemovalDisallowed</key>
	<false/>
	<key>PayloadType</key>
	<string>Configuration</string>
	<key>PayloadUUID</key>
	<string>${uuidEstavel(`perfil-${id}`)}</string>
	<key>PayloadVersion</key>
	<integer>1</integer>
</dict>
</plist>
`;
}
