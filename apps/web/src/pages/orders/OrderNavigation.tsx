import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export function OrderNavigation() {
  return (
    <nav aria-label="Order navigation" className="order-navigation">
      <Link to="/orders" className="border border-[#e5def2] bg-white shadow-sm">
        <ArrowLeft size={16} />
        Orders
      </Link>
    </nav>
  );
}
