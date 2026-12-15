"""Nauticonnect : la coquille Android ouvre l'appli avec Chrome quand il est installe et actif
(Samsung Internet efface la connexion et bloque les notifications). Ajoute createTwaLauncher()."""
import pathlib, sys
root = pathlib.Path(sys.argv[1])
f = next(root.rglob('LauncherActivity.java'))
src = f.read_text(encoding='utf-8')
if 'createTwaLauncher' not in src:
    add = '''
    // Nauticonnect : ouvrir l'appli avec Chrome quand il est installe et actif
    // (Samsung Internet efface la connexion et bloque les notifications).
    @Override
    protected com.google.androidbrowserhelper.trusted.TwaLauncher createTwaLauncher() {
        try {
            android.content.pm.ApplicationInfo ai = getPackageManager().getApplicationInfo("com.android.chrome", 0);
            if (ai.enabled) {
                return new com.google.androidbrowserhelper.trusted.TwaLauncher(this, "com.android.chrome");
            }
        } catch (Exception e) {
            // Chrome absent : navigateur par defaut
        }
        return super.createTwaLauncher();
    }
}
'''
    i = src.rfind('}')
    f.write_text(src[:i] + add.lstrip('\n'), encoding='utf-8')
print('Modifie :', f)
