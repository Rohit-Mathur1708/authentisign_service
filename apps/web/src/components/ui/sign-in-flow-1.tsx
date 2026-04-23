import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Check, Loader2 } from "lucide-react";
import * as THREE from "three";
import { authApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";

type Uniforms = {
  [key: string]: {
    value: number[] | number[][] | number;
    type: string;
  };
};

interface ShaderProps {
  source: string;
  uniforms: {
    [key: string]: {
      value: number[] | number[][] | number;
      type: string;
    };
  };
  maxFps?: number;
}

interface SignInPageProps {
  className?: string;
  mode?: "login" | "signup";
}

export const CanvasRevealEffect = ({
  animationSpeed = 10,
  opacities = [0.3, 0.3, 0.3, 0.5, 0.5, 0.5, 0.8, 0.8, 0.8, 1],
  colors = [[0, 255, 255]],
  containerClassName,
  dotSize,
  showGradient = true,
  reverse = false,
}: {
  animationSpeed?: number;
  opacities?: number[];
  colors?: number[][];
  containerClassName?: string;
  dotSize?: number;
  showGradient?: boolean;
  reverse?: boolean;
}) => {
  return (
    <div className={cn("h-full relative w-full", containerClassName)}>
      <div className="h-full w-full">
        <DotMatrix
          colors={colors ?? [[0, 255, 255]]}
          dotSize={dotSize ?? 3}
          opacities={
            opacities ?? [0.3, 0.3, 0.3, 0.5, 0.5, 0.5, 0.8, 0.8, 0.8, 1]
          }
          shader={`
            ${reverse ? "u_reverse_active" : "false"}_;
            animation_speed_factor_${animationSpeed.toFixed(1)}_;
          `}
          center={["x", "y"]}
        />
      </div>
      {showGradient && (
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
      )}
    </div>
  );
};

interface DotMatrixProps {
  colors?: number[][];
  opacities?: number[];
  totalSize?: number;
  dotSize?: number;
  shader?: string;
  center?: ("x" | "y")[];
}

const DotMatrix: React.FC<DotMatrixProps> = ({
  colors = [[0, 0, 0]],
  opacities = [0.04, 0.04, 0.04, 0.04, 0.04, 0.08, 0.08, 0.08, 0.08, 0.14],
  totalSize = 20,
  dotSize = 2,
  shader = "",
  center = ["x", "y"],
}) => {
  const uniforms = React.useMemo(() => {
    let colorsArray = [
      colors[0],
      colors[0],
      colors[0],
      colors[0],
      colors[0],
      colors[0],
    ];
    if (colors.length === 2) {
      colorsArray = [
        colors[0],
        colors[0],
        colors[0],
        colors[1],
        colors[1],
        colors[1],
      ];
    } else if (colors.length === 3) {
      colorsArray = [
        colors[0],
        colors[0],
        colors[1],
        colors[1],
        colors[2],
        colors[2],
      ];
    }
    return {
      u_colors: {
        value: colorsArray.map((color) => [
          color[0] / 255,
          color[1] / 255,
          color[2] / 255,
        ]),
        type: "uniform3fv",
      },
      u_opacities: {
        value: opacities,
        type: "uniform1fv",
      },
      u_total_size: {
        value: totalSize,
        type: "uniform1f",
      },
      u_dot_size: {
        value: dotSize,
        type: "uniform1f",
      },
      u_reverse: {
        value: shader.includes("u_reverse_active") ? 1 : 0,
        type: "uniform1i",
      },
    };
  }, [colors, opacities, totalSize, dotSize, shader]);

  return (
    <Shader
      source={`
        precision mediump float;
        in vec2 fragCoord;

        uniform float u_time;
        uniform float u_opacities[10];
        uniform vec3 u_colors[6];
        uniform float u_total_size;
        uniform float u_dot_size;
        uniform vec2 u_resolution;
        uniform int u_reverse;

        out vec4 fragColor;

        float PHI = 1.61803398874989484820459;
        float random(vec2 xy) {
            return fract(tan(distance(xy * PHI, xy) * 0.5) * xy.x);
        }
        float map(float value, float min1, float max1, float min2, float max2) {
            return min2 + (value - min1) * (max2 - min2) / (max1 - min1);
        }

        void main() {
            vec2 st = fragCoord.xy;
            ${
              center.includes("x")
                ? "st.x -= abs(floor((mod(u_resolution.x, u_total_size) - u_dot_size) * 0.5));"
                : ""
            }
            ${
              center.includes("y")
                ? "st.y -= abs(floor((mod(u_resolution.y, u_total_size) - u_dot_size) * 0.5));"
                : ""
            }

            float opacity = step(0.0, st.x);
            opacity *= step(0.0, st.y);

            vec2 st2 = vec2(int(st.x / u_total_size), int(st.y / u_total_size));

            float frequency = 5.0;
            float show_offset = random(st2);
            float rand = random(st2 * floor((u_time / frequency) + show_offset + frequency));
            opacity *= u_opacities[int(rand * 10.0)];
            opacity *= 1.0 - step(u_dot_size / u_total_size, fract(st.x / u_total_size));
            opacity *= 1.0 - step(u_dot_size / u_total_size, fract(st.y / u_total_size));

            vec3 color = u_colors[int(show_offset * 6.0)];

            float animation_speed_factor = 0.5;
            vec2 center_grid = u_resolution / 2.0 / u_total_size;
            float dist_from_center = distance(center_grid, st2);

            float timing_offset_intro = dist_from_center * 0.01 + (random(st2) * 0.15);

            float max_grid_dist = distance(center_grid, vec2(0.0, 0.0));
            float timing_offset_outro = (max_grid_dist - dist_from_center) * 0.02 + (random(st2 + 42.0) * 0.2);

            float current_timing_offset;
            if (u_reverse == 1) {
                current_timing_offset = timing_offset_outro;
                opacity *= 1.0 - step(current_timing_offset, u_time * animation_speed_factor);
                opacity *= clamp((step(current_timing_offset + 0.1, u_time * animation_speed_factor)) * 1.25, 1.0, 1.25);
            } else {
                current_timing_offset = timing_offset_intro;
                opacity *= step(current_timing_offset, u_time * animation_speed_factor);
                opacity *= clamp((1.0 - step(current_timing_offset + 0.1, u_time * animation_speed_factor)) * 1.25, 1.0, 1.25);
            }

            fragColor = vec4(color, opacity);
            fragColor.rgb *= fragColor.a;
        }`}
      uniforms={uniforms}
      maxFps={60}
    />
  );
};

const ShaderMaterial = ({
  source,
  uniforms,
}: {
  source: string;
  hovered?: boolean;
  maxFps?: number;
  uniforms: Uniforms;
}) => {
  const { size } = useThree();
  const ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const timestamp = clock.getElapsedTime();

    const material = ref.current.material as THREE.ShaderMaterial;
    const timeLocation = material.uniforms.u_time;
    timeLocation.value = timestamp;
  });

  const getUniforms = () => {
    const preparedUniforms: Record<string, unknown> = {};

    for (const uniformName in uniforms) {
      const uniform = uniforms[uniformName];

      switch (uniform.type) {
        case "uniform1f":
          preparedUniforms[uniformName] = { value: uniform.value, type: "1f" };
          break;
        case "uniform1i":
          preparedUniforms[uniformName] = { value: uniform.value, type: "1i" };
          break;
        case "uniform3f":
          preparedUniforms[uniformName] = {
            value: new THREE.Vector3().fromArray(uniform.value as number[]),
            type: "3f",
          };
          break;
        case "uniform1fv":
          preparedUniforms[uniformName] = { value: uniform.value, type: "1fv" };
          break;
        case "uniform3fv":
          preparedUniforms[uniformName] = {
            value: (uniform.value as number[][]).map((v: number[]) =>
              new THREE.Vector3().fromArray(v),
            ),
            type: "3fv",
          };
          break;
        case "uniform2f":
          preparedUniforms[uniformName] = {
            value: new THREE.Vector2().fromArray(uniform.value as number[]),
            type: "2f",
          };
          break;
        default:
          console.error(`Invalid uniform type for '${uniformName}'.`);
          break;
      }
    }

    preparedUniforms["u_time"] = { value: 0, type: "1f" };
    preparedUniforms["u_resolution"] = {
      value: new THREE.Vector2(size.width * 2, size.height * 2),
    };
    return preparedUniforms;
  };

  const material = useMemo(() => {
    const materialObject = new THREE.ShaderMaterial({
      vertexShader: `
      precision mediump float;
      in vec2 coordinates;
      uniform vec2 u_resolution;
      out vec2 fragCoord;
      void main(){
        float x = position.x;
        float y = position.y;
        gl_Position = vec4(x, y, 0.0, 1.0);
        fragCoord = (position.xy + vec2(1.0)) * 0.5 * u_resolution;
        fragCoord.y = u_resolution.y - fragCoord.y;
      }
      `,
      fragmentShader: source,
      uniforms: getUniforms() as Record<string, THREE.IUniform>,
      glslVersion: THREE.GLSL3,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
    });

    return materialObject;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, source]);

  return (
    <mesh ref={ref}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
};

const Shader: React.FC<ShaderProps> = ({ source, uniforms, maxFps = 60 }) => {
  return (
    <Canvas className="absolute inset-0 h-full w-full">
      <ShaderMaterial source={source} uniforms={uniforms} maxFps={maxFps} />
    </Canvas>
  );
};

function MiniNavbar() {
  const logoElement = (
    <div className="relative h-5 w-5 flex items-center justify-center">
      <span className="absolute h-1.5 w-1.5 rounded-full bg-white/40 top-0 left-1/2 transform -translate-x-1/2 shadow-[0_0_10px_rgba(255,255,255,0.18)]"></span>
      <span className="absolute h-1.5 w-1.5 rounded-full bg-white/22 left-0 top-1/2 transform -translate-y-1/2"></span>
      <span className="absolute h-1.5 w-1.5 rounded-full bg-white/22 right-0 top-1/2 transform -translate-y-1/2"></span>
      <span className="absolute h-1.5 w-1.5 rounded-full bg-white/40 bottom-0 left-1/2 transform -translate-x-1/2 shadow-[0_0_10px_rgba(255,255,255,0.18)]"></span>
    </div>
  );

  const brandElement = (
    <a
      href="/"
      className="flex min-w-0 items-center gap-3 text-white transition-opacity duration-200 hover:opacity-95"
      aria-label="Authentisign home"
    >
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-white/[0.14] via-white/[0.07] to-white/[0.03] shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_10px_24px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.16)]">
        {logoElement}
      </span>
      <span className="truncate text-[15px] font-bold tracking-[0.2em] uppercase text-white sm:text-base">
        AuthentiSign
      </span>
    </a>
  );

  const loginButtonElement = (
    <a
      href="/login"
      className="min-w-[92px] px-5 py-2.5 text-center text-sm border border-white/12 bg-white/[0.07] text-white rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-white/25 hover:bg-white/[0.11] transition-colors duration-200"
    >
      Login
    </a>
  );

  const signupButtonElement = (
    <div className="relative group w-full sm:w-auto">
      <div
        className="absolute inset-0 -m-2 rounded-full
                     hidden sm:block
                     bg-white/[0.12]
                     opacity-55 filter blur-lg pointer-events-none
                     transition-all duration-300 ease-out
                     group-hover:opacity-75 group-hover:blur-xl group-hover:-m-3"
      ></div>
      <a
        href="/signup"
        className="relative z-10 block min-w-[108px] px-5 py-2.5 text-center text-sm font-bold text-black bg-gradient-to-br from-white via-gray-100 to-gray-300 rounded-full shadow-[0_8px_18px_rgba(255,255,255,0.16),inset_0_1px_0_rgba(255,255,255,0.6)] hover:from-white hover:to-gray-200 transition-all duration-200"
      >
        Signup
      </a>
    </div>
  );

  return (
    <header
      className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-20
                       flex items-center
                       px-4 py-3 sm:px-5 backdrop-blur-xl
                       rounded-full
                       border border-white/12 bg-[rgba(8,8,8,0.88)]
                       shadow-[0_18px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.05)]
                       w-[calc(100%-2rem)] sm:w-auto max-w-[calc(100%-2rem)]
                       transition-[border-radius] duration-0 ease-in-out`}
    >
      <div className="flex w-full items-center justify-center gap-3 sm:w-auto sm:gap-5">
        <div className="min-w-0 shrink-0">{brandElement}</div>

        <div className="flex shrink-0 items-center gap-2.5">
          {loginButtonElement}
          {signupButtonElement}
        </div>
      </div>
    </header>
  );
}

type AuthStep = "form" | "code" | "success";

type AuthFormState = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
};

const emptyCode = ["", "", "", "", "", ""];

export const SignInPage = ({ className, mode = "signup" }: SignInPageProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register, isAuthenticated } = useAuth();
  const isLogin = mode === "login";
  const [formState, setFormState] = useState<AuthFormState>({
    firstName: "",
    lastName: "",
    email: isLogin
      ? new URLSearchParams(location.search).get("email") || ""
      : "",
    password: "",
  });
  const [step, setStep] = useState<AuthStep>("form");
  const [code, setCode] = useState(emptyCode);
  const codeInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [initialCanvasVisible, setInitialCanvasVisible] = useState(true);
  const [reverseCanvasVisible, setReverseCanvasVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (isLogin) {
      const emailFromQuery =
        new URLSearchParams(location.search).get("email") || "";
      setFormState((current) => ({
        ...current,
        email: emailFromQuery || current.email,
      }));
    }
  }, [isLogin, location.search]);

  const updateField = (field: keyof AuthFormState, value: string) => {
    setFormState((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const validateForm = () => {
    const trimmedEmail = formState.email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return "Enter a valid email address";
    }

    if (!formState.password || formState.password.length < 8) {
      return "Password must be at least 8 characters";
    }

    if (!isLogin) {
      if (!formState.firstName.trim()) {
        return "First name is required";
      }
      if (!formState.lastName.trim()) {
        return "Last name is required";
      }
    }

    return null;
  };

  const sendCode = useCallback(async (targetEmail: string) => {
    setIsLoading(true);
    setError("");
    setStatusMessage("");
    try {
      await authApi.sendCode(targetEmail);
      setStatusMessage(`A 6-digit code was sent to ${targetEmail}`);
      return true;
    } catch (err) {
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response
              ?.data?.message
          : undefined;
      setError(
        message || (err instanceof Error ? err.message : "Failed to send code"),
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const completeAuth = useCallback(
    async (fullCode: string) => {
      const normalizedEmail = formState.email.trim().toLowerCase();

      setIsLoading(true);
      setError("");
      setStatusMessage("Verifying code...");

      try {
        await authApi.verifyCode(normalizedEmail, fullCode);

        if (isLogin) {
          await login(normalizedEmail, formState.password);
        } else {
          await register({
            firstName: formState.firstName.trim(),
            lastName: formState.lastName.trim(),
            email: normalizedEmail,
            password: formState.password,
          });
        }

        setStatusMessage(
          isLogin ? "Signed in successfully" : "Account created successfully",
        );
        setReverseCanvasVisible(true);
        setTimeout(() => setInitialCanvasVisible(false), 50);
        setStep("success");
        setTimeout(() => {
          navigate("/", { replace: true });
        }, 900);
      } catch (err) {
        const message =
          err && typeof err === "object" && "response" in err
            ? (err as { response?: { data?: { message?: string } } }).response
                ?.data?.message
            : undefined;
        setError(
          message ||
            (err instanceof Error ? err.message : "Verification failed"),
        );
        setStatusMessage("");
        setCode([...emptyCode]);
        setTimeout(() => codeInputRefs.current[0]?.focus(), 50);
      } finally {
        setIsLoading(false);
      }
    },
    [formState, isLogin, login, navigate, register],
  );

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    const normalizedEmail = formState.email.trim().toLowerCase();
    setFormState((current) => ({ ...current, email: normalizedEmail }));
    const sent = await sendCode(normalizedEmail);
    if (sent) {
      setCode([...emptyCode]);
      setStep("code");
    }
  };

  useEffect(() => {
    if (step === "code") {
      setTimeout(() => {
        codeInputRefs.current[0]?.focus();
      }, 500);
    }
  }, [step]);

  const handleCodeChange = async (index: number, value: string) => {
    if (value.length <= 1) {
      const newCode = [...code];
      newCode[index] = value;
      setCode(newCode);

      if (value && index < 5) {
        codeInputRefs.current[index + 1]?.focus();
      }

      if (index === 5 && value) {
        const isComplete = newCode.every((digit) => digit.length === 1);
        if (isComplete) {
          const fullCode = newCode.join("");
          await completeAuth(fullCode);
        }
      }
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      codeInputRefs.current[index - 1]?.focus();
    }
  };

  const handleBackClick = () => {
    setStep("form");
    setCode([...emptyCode]);
    setError("");
    setStatusMessage("");
    setReverseCanvasVisible(false);
    setInitialCanvasVisible(true);
  };

  const handleResendCode = async () => {
    const normalizedEmail = formState.email.trim().toLowerCase();
    if (!normalizedEmail || isLoading) return;
    await sendCode(normalizedEmail);
  };

  const handleContinueFromCode = async () => {
    if (code.some((digit) => !digit)) {
      setError("Enter the full 6-digit code");
      return;
    }
    await completeAuth(code.join(""));
  };

  const headline = isLogin
    ? "Sign in to Authentisign"
    : "Create your Authentisign admin account";
  const subheadline = isLogin
    ? "Use your password and email verification code"
    : "Start with your details, password, and email verification";
  const switchHref = isLogin ? "/signup" : "/login";
  const switchLabel = isLogin
    ? "Create an account"
    : "Already have an account?";
  const switchAction = isLogin ? "Sign up" : "Sign in";

  return (
    <div
      className={cn(
        "flex w-[100%] flex-col min-h-screen bg-black relative",
        className,
      )}
    >
      <div className="absolute inset-0 z-0">
        {initialCanvasVisible && (
          <div className="absolute inset-0">
            <CanvasRevealEffect
              animationSpeed={3}
              containerClassName="bg-black"
              colors={[
                [255, 255, 255],
                [255, 255, 255],
              ]}
              dotSize={6}
              reverse={false}
            />
          </div>
        )}

        {reverseCanvasVisible && (
          <div className="absolute inset-0">
            <CanvasRevealEffect
              animationSpeed={4}
              containerClassName="bg-black"
              colors={[
                [255, 255, 255],
                [255, 255, 255],
              ]}
              dotSize={6}
              reverse={true}
            />
          </div>
        )}

        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(0,0,0,1)_0%,_transparent_100%)]" />
        <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-black to-transparent" />
      </div>

      {/* Content Layer */}
      <div className="relative z-10 flex flex-col flex-1">
        <MiniNavbar />

        <div className="flex flex-1 flex-col lg:flex-row">
          <div className="flex-1 flex flex-col justify-center items-center">
            <div className="w-full mt-[150px] max-w-sm">
              <AnimatePresence mode="wait">
                {step === "form" ? (
                  <motion.div
                    key="form-step"
                    initial={{ opacity: 0, x: -100 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="space-y-6 text-center"
                  >
                    <div className="space-y-1">
                      <h1 className="text-[2.5rem] font-bold leading-[1.1] tracking-tight text-white">
                        {headline}
                      </h1>
                      <p className="text-[1.1rem] text-white/60 font-light">
                        {subheadline}
                      </p>
                    </div>

                    <div className="space-y-4">
                      <form onSubmit={handleEmailSubmit}>
                        <div className="space-y-3 text-left">
                          {!isLogin && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <input
                                type="text"
                                placeholder="First name"
                                value={formState.firstName}
                                onChange={(e) =>
                                  updateField("firstName", e.target.value)
                                }
                                className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
                                disabled={isLoading}
                              />
                              <input
                                type="text"
                                placeholder="Last name"
                                value={formState.lastName}
                                onChange={(e) =>
                                  updateField("lastName", e.target.value)
                                }
                                className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
                                disabled={isLoading}
                              />
                            </div>
                          )}
                          <input
                            type="email"
                            placeholder="you@company.com"
                            value={formState.email}
                            onChange={(e) =>
                              updateField("email", e.target.value)
                            }
                            className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
                            required
                            disabled={isLoading}
                          />
                          <input
                            type="password"
                            placeholder={
                              isLogin
                                ? "Enter your password"
                                : "Create a password"
                            }
                            value={formState.password}
                            onChange={(e) =>
                              updateField("password", e.target.value)
                            }
                            className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
                            required
                            disabled={isLoading}
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 font-medium text-black transition-colors hover:bg-white/90 disabled:opacity-50"
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : null}
                          {isLogin
                            ? "Send verification code"
                            : "Continue to verification"}
                        </button>

                        {error && (
                          <p className="mt-2 text-sm text-red-400">{error}</p>
                        )}
                        {statusMessage && (
                          <p className="mt-2 text-sm text-emerald-300">
                            {statusMessage}
                          </p>
                        )}
                      </form>

                      {isLogin && (
                        <p className="mt-3 text-center">
                          <a
                            href="/forgot-password"
                            className="text-sm text-white/40 underline underline-offset-4 hover:text-white/60"
                          >
                            Forgot your password?
                          </a>
                        </p>
                      )}
                    </div>

                    <p className="pt-6 text-sm text-white/40">
                      {switchLabel}{" "}
                      <a
                        href={switchHref}
                        className="text-white underline underline-offset-4 hover:text-white/80"
                      >
                        {switchAction}
                      </a>
                    </p>
                  </motion.div>
                ) : step === "code" ? (
                  <motion.div
                    key="code-step"
                    initial={{ opacity: 0, x: 100 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 100 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="space-y-6 text-center"
                  >
                    <div className="space-y-1">
                      <h1 className="text-[2.5rem] font-bold leading-[1.1] tracking-tight text-white">
                        We sent you a code
                      </h1>
                      <p className="text-[1.25rem] text-white/50 font-light">
                        Enter the 6-digit code and we&apos;ll{" "}
                        {isLogin
                          ? "sign you in"
                          : "finish creating your account"}
                      </p>
                    </div>

                    <div className="w-full">
                      <div className="relative rounded-full py-4 px-5 border border-white/10 bg-transparent">
                        <div className="flex items-center justify-center">
                          {code.map((digit, i) => (
                            <div key={i} className="flex items-center">
                              <div className="relative">
                                <input
                                  ref={(el) => {
                                    codeInputRefs.current[i] = el;
                                  }}
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  maxLength={1}
                                  value={digit}
                                  onChange={(e) =>
                                    handleCodeChange(i, e.target.value)
                                  }
                                  onKeyDown={(e) => handleKeyDown(i, e)}
                                  className="w-8 appearance-none border-none bg-transparent text-center text-xl text-white focus:outline-none focus:ring-0"
                                  style={{ caretColor: "transparent" }}
                                  disabled={isLoading}
                                />
                                {!digit && (
                                  <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center pointer-events-none">
                                    <span className="text-xl text-white">
                                      0
                                    </span>
                                  </div>
                                )}
                              </div>
                              {i < 5 && (
                                <span className="text-white/20 text-xl">|</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      {error && (
                        <p className="text-red-400 text-sm mb-2">{error}</p>
                      )}
                      {statusMessage && (
                        <p className="mb-2 text-sm text-emerald-300">
                          {statusMessage}
                        </p>
                      )}
                      <motion.p
                        className="text-white/50 hover:text-white/70 transition-colors cursor-pointer text-sm"
                        whileHover={{ scale: 1.02 }}
                        transition={{ duration: 0.2 }}
                        onClick={handleResendCode}
                      >
                        {isLoading ? "Sending..." : "Resend code"}
                      </motion.p>
                    </div>

                    <div className="flex w-full gap-3">
                      <motion.button
                        onClick={handleBackClick}
                        className="rounded-full bg-white text-black font-medium px-8 py-3 hover:bg-white/90 transition-colors w-[30%]"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ duration: 0.2 }}
                      >
                        Back
                      </motion.button>
                      <motion.button
                        className={`flex-1 rounded-full font-medium py-3 border transition-all duration-300 ${
                          code.every((d) => d !== "")
                            ? "bg-white text-black border-transparent hover:bg-white/90 cursor-pointer"
                            : "bg-[#111] text-white/50 border-white/10 cursor-not-allowed"
                        }`}
                        type="button"
                        disabled={!code.every((d) => d !== "")}
                        onClick={handleContinueFromCode}
                      >
                        {isLoading
                          ? "Checking..."
                          : isLogin
                            ? "Verify and sign in"
                            : "Verify and create account"}
                      </motion.button>
                    </div>

                    <p className="pt-6 text-sm text-white/40">
                      Need to fix something?{" "}
                      <button
                        type="button"
                        onClick={handleBackClick}
                        className="text-white underline underline-offset-4 hover:text-white/80"
                      >
                        Edit your details
                      </button>
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="success-step"
                    initial={{ opacity: 0, y: 50 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.4,
                      ease: "easeOut",
                      delay: 0.3,
                    }}
                    className="space-y-6 text-center"
                  >
                    <div className="space-y-1">
                      <h1 className="text-[2.5rem] font-bold leading-[1.1] tracking-tight text-white">
                        {isLogin ? "Welcome back" : "Account ready"}
                      </h1>
                      <p className="text-[1.25rem] text-white/50 font-light">
                        Redirecting you to the admin dashboard
                      </p>
                    </div>

                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5, delay: 0.5 }}
                      className="py-10"
                    >
                      <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-white to-white/70 flex items-center justify-center">
                        <Check className="h-8 w-8 text-black" />
                      </div>
                    </motion.div>

                    <motion.button
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 1 }}
                      className="w-full rounded-full bg-white text-black font-medium py-3 hover:bg-white/90 transition-colors"
                      onClick={() => navigate("/", { replace: true })}
                    >
                      Continue to Dashboard
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
