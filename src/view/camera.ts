import { Vector3, type PerspectiveCamera } from 'three'
import { clamp, lerp, turn } from '../sim/math.ts'

export interface Subject { x: number; y: number; z: number; yaw: number; moving: boolean }
export interface Rival { x: number; y: number; z: number; height: number }

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt)

/**
 * Follows the player and, in a fight, keeps the foe in the picture by itself. It turns only when the foe leaves the
 * middle of the view, always glides and never shakes. Turning it by hand wins for a moment, then it eases back.
 */
export class FollowCamera {
  yaw = 0
  private pitch = 0.22
  private far = 5.5
  private readonly focus = new Vector3()
  private readonly eye = new Vector3()
  private hand = 9
  private fresh = true

  /** Cuts straight behind the subject on the next frame. */
  reset(yaw: number): void {
    this.yaw = yaw
    this.pitch = 0.22
    this.fresh = true
    this.hand = 9
  }

  update(camera: PerspectiveCamera, dt: number, p: Subject, rival: Rival | undefined, lookX: number, lookY: number): void {
    this.hand = lookX || lookY ? 0 : this.hand + dt
    this.yaw += lookX
    this.pitch = clamp(this.pitch + lookY, -0.35, 1.1)
    let pitch = 0.24, far = 5.4, x = p.x, y = p.y + 1.55, z = p.z
    if (rival) {
      const dx = rival.x - p.x, dz = rival.z - p.z, d = Math.hypot(dx, dz)
      if (this.hand > 0.9 && d > 0.8) {
        // A little freedom before it follows, more when the foe is close and swings past quickly.
        const off = turn(this.yaw, Math.atan2(dx, dz)), free = 0.16 + clamp(1.2 / d, 0, 0.35)
        const over = Math.abs(off) > free ? off - Math.sign(off) * free : 0
        this.yaw += over * ease(lerp(3.4, 1.9, clamp(3 / d, 0, 1)), dt)
      }
      // A tall foe is seen from further off and lower, so its raised weapon stays in the picture.
      const tall = Math.max(0, rival.height - 2)
      far = 5.2 + tall * 0.95 + clamp(d - 4, 0, 8) * 0.16
      pitch = clamp(0.27 - tall * 0.035 + (p.y - rival.y) * 0.03, 0.1, 0.4)
      const k = clamp(0.3 - d * 0.008, 0.16, 0.3)
      x = lerp(p.x, rival.x, k)
      z = lerp(p.z, rival.z, k)
      y += tall * 0.3
    } else if (this.hand > 1.4 && p.moving) {
      // Behind the runner, but not when they run towards the camera.
      const off = turn(this.yaw, p.yaw)
      this.yaw += off * Math.max(0, Math.cos(off * 0.55)) ** 2 * ease(1.5, dt)
    }
    if (this.hand > 0.9) this.pitch = lerp(this.pitch, pitch, ease(1.8, dt))
    if (this.fresh) {
      this.focus.set(x, y, z)
      this.far = far
      this.pitch = pitch
      this.fresh = false
    }
    this.focus.x = lerp(this.focus.x, x, ease(11, dt))
    this.focus.z = lerp(this.focus.z, z, ease(11, dt))
    this.focus.y = lerp(this.focus.y, y, ease(6, dt))
    this.far = lerp(this.far, far, ease(2.2, dt))
    const flat = Math.cos(this.pitch) * this.far
    this.eye.set(this.focus.x - Math.sin(this.yaw) * flat, this.focus.y + Math.sin(this.pitch) * this.far, this.focus.z - Math.cos(this.yaw) * flat)
    camera.position.copy(this.eye)
    camera.lookAt(this.focus)
  }
}
