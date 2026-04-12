import { motion } from "framer-motion";
import { useNavigate } from "react-router";
import { Home, Search } from "lucide-react";
import { MotionButton } from "../components/MotionButton";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
      <motion.div
        className="text-center"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="mb-8">
          <div className="mb-6 inline-flex h-24 w-24 items-center justify-center rounded-full bg-primary/10">
            <Search className="h-12 w-12 text-primary" />
          </div>
          <h1 className="mb-4 text-6xl font-bold text-gray-900">404</h1>
          <h2 className="mb-2 text-2xl font-semibold text-gray-700">Không tìm thấy trang</h2>
          <p className="mb-8 text-gray-600">Trang bạn đang tìm kiếm không tồn tại hoặc đã được di chuyển.</p>
        </div>

        <MotionButton type="button" variant="primary" className="!px-8 !py-3" onClick={() => navigate("/")}>
          <Home className="h-5 w-5" />
          Về trang chủ
        </MotionButton>
      </motion.div>
    </div>
  );
};

export default NotFound;
