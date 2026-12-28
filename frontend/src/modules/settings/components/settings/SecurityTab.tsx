const ITEMS = [
  { label: 'Encriptacion de credenciales API', value: 'AES-256-GCM' },
  { label: 'Hash de contraseñas', value: 'bcrypt (cost factor 12)' },
  { label: 'JWT Access Token TTL', value: '15 minutos' },
  { label: 'Refresh Token TTL', value: '30 días (httpOnly cookie)' },
  { label: 'CORS', value: 'Por dominio de proyecto' },
  { label: 'PostgreSQL', value: 'Solo acceso local (no expuesto)' },
  { label: 'Certificado SSL', value: "Let's Encrypt (auto-renewal)" },
  { label: 'Pre-signed URLs', value: '15 min expiracion' },
];

export default function SecurityTab() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold leading-tight">Seguridad</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Configuración de seguridad del sistema</p>
      </div>
      <div className="-mx-4 divide-y divide-border/60 border-y border-border lg:-mx-6">
        {ITEMS.map((s) => (
          <div key={s.label} className="flex items-center justify-between gap-3 px-4 py-3 lg:px-6">
            <div className="min-w-0">
                <p className="text-sm font-medium">{s.label}</p>
                <p className="text-secundario text-muted-foreground">{s.value}</p>
              </div>
            <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-success-soft text-success-soft-foreground">OK</span>
          </div>
        ))}
      </div>
    </div>
  );
}
