import { Matrix4, Quaternion, Vector3 } from 'three'

const m = new Matrix4(), z = new Vector3(), dir = new Vector3(), side = new Vector3(), upper = new Vector3(), lower = new Vector3(), elbow = new Vector3()

/** The rotation whose x axis is `x` and whose y axis is as near `y` as it can be. */
export function basis(out: Quaternion, x: Vector3, y: Vector3): Quaternion {
  z.crossVectors(x, y).normalize()
  side.crossVectors(z, x)
  return out.setFromRotationMatrix(m.makeBasis(x, side, z))
}

/** How a two-part limb lies at rest: which way it runs and the axis its joint turns about. */
export class Limb {
  private readonly invUpper: Quaternion
  private readonly invLower: Quaternion
  private readonly a: number
  private readonly b: number

  constructor(root: Vector3, joint: Vector3, end: Vector3, hinge: Vector3, restUpper: Quaternion, restLower: Quaternion) {
    this.a = root.distanceTo(joint)
    this.b = joint.distanceTo(end)
    this.invUpper = basis(new Quaternion(), upper.subVectors(joint, root).normalize(), hinge).invert().multiply(restUpper)
    this.invLower = basis(new Quaternion(), lower.subVectors(end, joint).normalize(), hinge).invert().multiply(restLower)
  }

  /** Turns the two parts so the limb runs from `root` to `target`, its joint towards `pole`. */
  solve(root: Vector3, target: Vector3, pole: Vector3, outUpper: Quaternion, outLower: Quaternion): void {
    const { a, b } = this
    dir.subVectors(target, root)
    const d = Math.min(a + b - 0.002 * a, Math.max(Math.abs(a - b) + 0.02 * a, dir.length()))
    dir.normalize()
    side.copy(pole).addScaledVector(dir, -pole.dot(dir))
    if (side.lengthSq() < 1e-6) side.set(0, 1, 0).addScaledVector(dir, -dir.y)
    side.normalize()
    const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along))
    elbow.copy(dir).multiplyScalar(along).addScaledVector(side, out)
    const hinge = upper.crossVectors(side, dir).clone()
    lower.copy(dir).multiplyScalar(d).sub(elbow).normalize()
    basis(outUpper, elbow.normalize(), hinge).multiply(this.invUpper)
    basis(outLower, lower, hinge).multiply(this.invLower)
  }
}
