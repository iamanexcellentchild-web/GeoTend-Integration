import secrets

# No 0/O or 1/I/L, so codes are easy to read aloud and copy from a board.
ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'


def random_code(length):
    return ''.join(secrets.choice(ALPHABET) for _ in range(length))
