import { useEffect, useState } from 'react';
import { COUNTRIES, findCountryByDialCode, flagEmoji, getDefaultCountry, type Country } from '../../lib/countries';

interface PhoneInputProps {
  label?: string;
  error?: string;
  hint?: string;
  /** Numéro complet avec indicatif, ex: "+221771234567". Chaîne vide si non renseigné. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  id?: string;
  name?: string;
}

function splitValue(value: string): { country: Country; national: string } {
  const country = findCountryByDialCode(value) ?? getDefaultCountry();
  const national = value.startsWith(country.dialCode)
    ? value.slice(country.dialCode.length)
    : value.replace(/^\+/, '');
  return { country, national };
}

export function PhoneInput({
  label,
  error,
  hint,
  value,
  onChange,
  placeholder = '77 000 00 00',
  required,
  disabled,
  autoComplete = 'tel',
  id,
  name,
}: PhoneInputProps) {
  const [country, setCountry] = useState<Country>(() => splitValue(value).country);
  const [national, setNational] = useState<string>(() => splitValue(value).national);

  useEffect(() => {
    const composed = national ? country.dialCode + national : '';
    if (composed === value) return;
    const next = splitValue(value);
    setCountry(next.country);
    setNational(next.national);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');

  function handleCountryChange(iso2: string) {
    const next = COUNTRIES.find((c) => c.iso2 === iso2) ?? getDefaultCountry();
    setCountry(next);
    onChange(national ? next.dialCode + national : '');
  }

  function handleNationalChange(raw: string) {
    const digits = raw.replace(/\D/g, '');
    setNational(digits);
    onChange(digits ? country.dialCode + digits : '');
  }

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2">
        <select
          aria-label="Indicatif pays"
          value={country.iso2}
          disabled={disabled}
          onChange={(e) => handleCountryChange(e.target.value)}
          className={['input-field', 'shrink-0', 'w-[112px]', 'px-2', error ? 'has-error' : ''].join(' ')}
        >
          {COUNTRIES.map((c) => (
            <option key={c.iso2} value={c.iso2}>
              {flagEmoji(c.iso2)} {c.dialCode}
            </option>
          ))}
        </select>
        <input
          id={inputId}
          name={name}
          type="tel"
          inputMode="tel"
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={national}
          onChange={(e) => handleNationalChange(e.target.value)}
          className={['input-field', 'flex-1', error ? 'has-error' : ''].join(' ')}
        />
      </div>
      {error && (
        <p className="text-xs" style={{ color: '#f87171' }}>
          {error}
        </p>
      )}
      {hint && !error && (
        <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.25)' }}>
          {hint}
        </p>
      )}
    </div>
  );
}