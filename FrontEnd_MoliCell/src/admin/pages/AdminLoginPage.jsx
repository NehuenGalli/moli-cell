import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAdminAuth } from '../context/useAdminAuth';
import { destinoSeguro } from '../utils/loginRedirect';
import { Button, Field, FormError, IconButton } from '../ui/kit';
import logo from '../../assets/logo-molicell.webp';
import '../ui/admin.css';
import './AdminLoginPage.css';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const { login, loading, isAuthenticated, initializing } = useAdminAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const destino = destinoSeguro(searchParams.get('volver'));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const errors = {};
    if (!email.trim()) errors.email = 'El campo es obligatorio';
    if (!password) errors.password = 'El campo es obligatorio';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});

    const res = await login(email, password);
    if (res.success) {
      navigate(destino, { replace: true });
    } else {
      setErrorMsg(res.error || 'Credenciales inválidas');
    }
  };

  if (initializing) {
    return <div role="status" aria-live="polite">Validando sesión…</div>;
  }

  if (isAuthenticated) {
    return <Navigate to={destino} replace />;
  }

  return (
    <div className="adm login">
      <div className="login-brand"><img src={logo} alt="Moli-Cell" /></div>
      <main>
        <form onSubmit={handleSubmit} noValidate>
          <h1>Panel de Moli-Cell</h1>
          <Field
            label="Correo electrónico"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="admin@ejemplo.com"
            value={email}
            error={formErrors.email}
            onChange={(value) => {
              setEmail(value);
              setFormErrors((prev) => ({ ...prev, email: '' }));
            }}
          />
          <Field
            label="Contraseña"
            icon={Lock}
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Tu contraseña"
            style={{ paddingRight: 50 }}
            value={password}
            error={formErrors.password}
            onChange={(value) => {
              setPassword(value);
              setFormErrors((prev) => ({ ...prev, password: '' }));
            }}
            after={<IconButton icon={showPassword ? EyeOff : Eye} label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword((v) => !v)} />}
          />
          <FormError>{errorMsg}</FormError>
          <Button type="submit" size="lg" full busy={loading} busyText="Ingresando…">Iniciar sesión</Button>
        </form>
      </main>
    </div>
  );
}
