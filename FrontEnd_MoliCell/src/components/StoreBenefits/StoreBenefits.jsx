import { MapPin, MessageCircle, Percent, Truck } from 'lucide-react';
import HomeActions from '../HomeActions/HomeActions';
import './StoreBenefits.css';

const BENEFITS = [
  { icon: Percent, title: '15% de descuento', text: 'Pagando en efectivo' },
  { icon: Truck, title: 'Envío', text: 'Hasta 20 km del local' },
  { icon: MapPin, title: 'Retiro en el local', text: 'Blas Parera 3, Quilmes' },
  { icon: MessageCircle, title: 'Te asesoramos', text: 'Por WhatsApp' },
];

export default function StoreBenefits() {
  return (
    <section className="benefits-section" aria-label="Beneficios de comprar en Moli-Cell">
      <ul className="benefits-list">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Icon size={24} aria-hidden="true" />
            <div>
              <strong>{title}</strong>
              <span>{text}</span>
            </div>
          </li>
        ))}
      </ul>
      <HomeActions />
    </section>
  );
}
