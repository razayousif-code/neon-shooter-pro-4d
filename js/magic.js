// ============================================
// Magic System
// ============================================

class MagicSystem {
    constructor(game) {
        this.game = game;
        this.spells = [];
    }

    registerSpell(spell) {
        this.spells.push(spell);
    }
}

// Base Spell Class
class Spell {
    constructor(name, manaCost, cooldown) {
        this.name = name;
        this.manaCost = manaCost;
        this.cooldown = cooldown;
        this.cooldownRemaining = 0;
    }

    cast(caster, game) {
        if (caster.mana >= this.manaCost && this.cooldownRemaining <= 0) {
            caster.mana -= this.manaCost;
            this.cooldownRemaining = this.cooldown;
            this.execute(caster, game);
            return true;
        }
        return false;
    }

    execute(caster, game) {
        // Override in subclasses
    }

    update(deltaTime) {
        this.cooldownRemaining -= deltaTime;
    }
}

// ============================================
// Offensive Spells
// ============================================

class ProjectileSpell extends Spell {
    constructor(name, manaCost, cooldown, projectileClass) {
        super(name, manaCost, cooldown);
        this.projectileClass = projectileClass;
    }

    execute(caster, game) {
        const direction = caster.mesh.getWorldDirection(new THREE.Vector3());
        const projectile = new this.projectileClass(game, caster.mesh.position.clone(), direction);
        game.bullets.push(projectile);
    }
}

// Fireball
class FireballProjectile {
    constructor(game, position, direction) {
        this.game = game;
        this.position = position.clone();
        this.position.add(direction.clone().multiplyScalar(2));
        this.direction = direction;
        this.velocity = direction.clone().multiplyScalar(30);
        this.lifetime = 5;
        this.radius = 0.5;
        this.damage = 35;
        this.speed = 30;
        this.hit = false;

        this.createMesh();
    }

    createMesh() {
        const geometry = new THREE.IcosahedronGeometry(0.5, 2);
        const material = new THREE.MeshBasicMaterial({
            color: 0xff6600,
            emissive: 0xff3300,
            emissiveIntensity: 0.8
        });
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.position.copy(this.position);
        this.game.scene.add(this.mesh);

        // Trail
        this.trailGeometry = new THREE.BufferGeometry();
        const positions = [];
        for (let i = 0; i < 20; i++) {
            positions.push(0, 0, 0);
        }
        this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
        const trailMaterial = new THREE.LineBasicMaterial({
            color: 0xff9900,
            transparent: true,
            opacity: 0.6
        });
        this.trail = new THREE.Line(this.trailGeometry, trailMaterial);
        this.game.scene.add(this.trail);
        this.trailPositions = [];
    }

    update(deltaTime) {
        this.lifetime -= deltaTime;

        // Move
        this.position.add(this.velocity.clone().multiplyScalar(deltaTime));
        this.mesh.position.copy(this.position);

        // Rotate
        this.mesh.rotation.x += 0.1;
        this.mesh.rotation.y += 0.1;

        // Add to trail
        this.trailPositions.push(this.position.clone());
        if (this.trailPositions.length > 20) {
            this.trailPositions.shift();
        }

        const positions = [];
        this.trailPositions.forEach(pos => {
            positions.push(pos.x, pos.y, pos.z);
        });
        this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));

        // Collision detection
        this.game.enemies.forEach(enemy => {
            if (!this.hit && this.mesh.position.distanceTo(enemy.mesh.position) < this.radius + 0.5) {
                this.onHit(enemy);
            }
        });

        // Check walls
        if (this.position.length() > 200) {
            this.lifetime = 0;
        }

        if (this.lifetime <= 0) {
            this.destroy();
        }
    }

    onHit(enemy) {
        this.hit = true;
        enemy.takeDamage(this.damage);

        // Explosion effect
        for (let i = 0; i < 15; i++) {
            const angle = (Math.random() * Math.PI * 2);
            const speed = Math.random() * 20 + 10;
            const particle = new Particle(this.game, this.position.clone(), {
                color: 0xff6600,
                size: Math.random() * 0.4 + 0.1,
                lifetime: 1
            });
            particle.velocity = new THREE.Vector3(
                Math.cos(angle) * speed,
                Math.random() * 15,
                Math.sin(angle) * speed
            );
            this.game.particles.push(particle);
        }

        // Sound
        if (this.game.sounds.explosion) this.game.sounds.explosion.play();

        this.destroy();
    }

    destroy() {
        this.game.scene.remove(this.mesh);
        this.game.scene.remove(this.trail);
    }
}

// Ice Shard
class IceShardProjectile {
    constructor(game, position, direction) {
        this.game = game;
        this.position = position.clone();
        this.position.add(direction.clone().multiplyScalar(2));
        this.direction = direction;
        this.velocity = direction.clone().multiplyScalar(40);
        this.lifetime = 3;
        this.damage = 25;
        this.freezeDuration = 2;
        this.hit = false;

        this.createMesh();
    }

    createMesh() {
        const geometry = new THREE.TetrahedronGeometry(0.4);
        const material = new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            emissive: 0x0088ff,
            emissiveIntensity: 0.6,
            metalness: 0.8,
            roughness: 0.1
        });
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.position.copy(this.position);
        this.game.scene.add(this.mesh);
    }

    update(deltaTime) {
        this.lifetime -= deltaTime;

        this.position.add(this.velocity.clone().multiplyScalar(deltaTime));
        this.mesh.position.copy(this.position);

        // Rotate
        this.mesh.rotation.x += 0.15;
        this.mesh.rotation.y += 0.15;

        // Collision
        this.game.enemies.forEach(enemy => {
            if (!this.hit && this.mesh.position.distanceTo(enemy.mesh.position) < 1) {
                this.onHit(enemy);
            }
        });

        if (this.lifetime <= 0) {
            this.destroy();
        }
    }

    onHit(enemy) {
        this.hit = true;
        enemy.takeDamage(this.damage);
        enemy.slow(this.freezeDuration);

        // Ice particles
        for (let i = 0; i < 10; i++) {
            const particle = new Particle(this.game, this.position.clone(), {
                color: 0x00ffff,
                size: 0.2,
                lifetime: 0.8
            });
            this.game.particles.push(particle);
        }

        this.destroy();
    }

    destroy() {
        this.game.scene.remove(this.mesh);
    }
}

// Lightning Bolt
class LightningSpell extends Spell {
    constructor() {
        super('Lightning', 40, 2);
    }

    execute(caster, game) {
        // Find all enemies in range
        const range = 30;
        const targets = [];

        game.enemies.forEach(enemy => {
            const distance = caster.mesh.position.distanceTo(enemy.mesh.position);
            if (distance < range) {
                targets.push(enemy);
            }
        });

        targets.sort((a, b) => {
            const distA = caster.mesh.position.distanceTo(a.mesh.position);
            const distB = caster.mesh.position.distanceTo(b.mesh.position);
            return distA - distB;
        });

        // Chain lightning
        let current = targets[0];
        const hit = new Set();

        while (current && hit.size < 5) {
            hit.add(current);
            current.takeDamage(30);

            // Draw lightning
            this.drawLightning(game, caster.mesh.position, current.mesh.position);

            // Particles
            for (let i = 0; i < 5; i++) {
                const particle = new Particle(game, current.mesh.position, {
                    color: 0xffff00,
                    size: 0.1,
                    lifetime: 0.5
                });
                game.particles.push(particle);
            }

            // Find next target
            let nextTarget = null;
            let minDistance = 10;
            targets.forEach(enemy => {
                if (!hit.has(enemy)) {
                    const distance = current.mesh.position.distanceTo(enemy.mesh.position);
                    if (distance < minDistance) {
                        minDistance = distance;
                        nextTarget = enemy;
                    }
                }
            });

            current = nextTarget;
        }
    }

    drawLightning(game, from, to) {
        const geometry = new THREE.BufferGeometry();
        const points = [from, to];
        geometry.setFromPoints(points);

        const material = new THREE.LineBasicMaterial({
            color: 0xffff00,
            linewidth: 3
        });

        const line = new THREE.Line(geometry, material);
        game.scene.add(line);

        setTimeout(() => game.scene.remove(line), 200);
    }
}

// ============================================
// Support Spells
// ============================================

class HealSpell extends Spell {
    constructor() {
        super('Heal', 30, 3);
    }

    execute(caster, game) {
        caster.heal(40);

        // Green healing particles
        for (let i = 0; i < 10; i++) {
            const particle = new Particle(game, caster.mesh.position, {
                color: 0x00ff00,
                size: 0.2,
                lifetime: 1
            });
            particle.velocity.y *= 2; // Rise upward
            game.particles.push(particle);
        }

        // Healing aura
        const haloGeometry = new THREE.TorusGeometry(1.5, 0.3, 16, 16);
        const haloMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            transparent: true,
            opacity: 0.6
        });
        const halo = new THREE.Mesh(haloGeometry, haloMaterial);
        halo.rotation.x = Math.PI / 4;
        halo.position.copy(caster.mesh.position);
        game.scene.add(halo);

        setTimeout(() => game.scene.remove(halo), 500);
    }
}

class BuffSpell extends Spell {
    constructor() {
        super('Power Boost', 25, 5);
    }

    execute(caster, game) {
        caster.damage *= 1.5;
        caster.speed *= 1.3;

        // Apply for 5 seconds
        setTimeout(() => {
            caster.damage /= 1.5;
            caster.speed /= 1.3;
        }, 5000);

        // Buff aura
        for (let i = 0; i < 8; i++) {
            const particle = new Particle(game, caster.mesh.position, {
                color: 0xff00ff,
                size: 0.15,
                lifetime: 1.5
            });
            game.particles.push(particle);
        }
    }
}
