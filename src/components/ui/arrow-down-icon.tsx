import type { SVGProps } from "react"

export function ArrowDownIcon({ size = 24, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      {...props}
    >
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
        <path strokeDasharray="20" d="M12 3l0 17.5">
          <animate fill="freeze" attributeName="stroke-dashoffset" dur="0.3s" values="20;0" />
        </path>
        <path strokeDasharray="12" strokeDashoffset="12" d="M12 21l7 -7M12 21l-7 -7">
          <animate fill="freeze" attributeName="stroke-dashoffset" begin="0.3s" dur="0.2s" to="0" />
        </path>
      </g>
    </svg>
  )
}

export default ArrowDownIcon
